import type { Renderer } from '../../../../src/@types/rendering/Renderer';
/**
 * pickProgram — the parallel per-slab pick program over the content-layer
 * registry.
 *
 * These tests isolate the program's orchestration from both the heavy
 * frame-context derivation and the real GPU: `pickFrameContext` is mocked to
 * a controlled `FrameView | null`, the `passes` dep is a set of fake
 * `ContentPass`es with `drawPick` / `enabled` spies, and the device is a fake
 * that records texture allocations, pass descriptors, and staging readbacks.
 * The per-slab draw work each `drawPick` delegates to (galaxyPickRenderer /
 * proceduralDiskRenderer / …) is covered by those renderers' own suites — the
 * program only calls `pass.drawPick` in registry order. It reads a pass's NAME
 * to resolve its slab off `FRAME_ORDER`, which is why the fakes below borrow
 * real names (see `borrowedName`).
 */

import { describe, it, expect, vi } from 'vitest';
import { mat4d } from 'wgpu-matrix';

// Mock the pick-time camera derivation: the program calls `pickFrameContext`
// internally, but reproducing a ready context through the real derivation
// (isEngineReady + assembleOrbitCamera + deriveSlabs) needs a fully-wired
// EngineState. Mocking it lets each test hand the program a controlled ctx
// (or null) — the real derivation is pinned in `pickFrameContext.test.ts`.
vi.mock('../../../../src/services/gpu/renderers/bodies/render/beginBodyPickSubmit', () => ({
  beginBodyPickSubmit: vi.fn(),
}));
vi.mock('../../../../src/services/engine/helpers/pickFrameContext', () => ({
  pickFrameContext: vi.fn(),
}));

import { beginBodyPickSubmit } from '../../../../src/services/gpu/renderers/bodies/render/beginBodyPickSubmit';
import { createPickProgram } from '../../../../src/services/engine/frame/pickProgram';
import { pickFrameContext } from '../../../../src/services/engine/helpers/pickFrameContext';
import { NEAR0, COSMO, slabViewOf } from '../../../../src/services/engine/frame/slabs';
import { windowedSlabView } from '../../../../src/services/engine/frame/windowedSlabView';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import {
  PICK_SENTINEL_OFFSET,
  SELECTION_SOURCE_SHIFT,
} from '../../../../src/data/selectionEncoding';
import { trivialPipelineSpec } from '../../../helpers/gpu/trivialPipelineSpec';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { makeSlab } from '../../../fixtures/makeSlab';
import type { ContentPass } from '../../../../src/@types/engine/frame/ContentPass';
import type { FrameView } from '../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../src/@types/engine/frame/SlabView';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { Slab } from '../../../../src/@types/engine/frame/Slab';
import { asSceneBodyId } from '../../../../src/utils/scene/asSceneBodyId';

// ── Fixtures ──────────────────────────────────────────────────────────────

const CANVAS = { width: 100, height: 80 } as unknown as HTMLCanvasElement;

/** A ready ctx whose only substance is the two-slab table `slabViewOf` reads. */
function makeCtx(): FrameView {
  const slab = (index: number): Slab => ({
    index,
    near: 0.01,
    far: 50000,
    vp: new Float64Array(16),
    frame: { kind: 'world-mpc', originRelative: false },
    distanceRangeM: [0.01 * SCALE_UNITS.MPC_TO_M, 50000 * SCALE_UNITS.MPC_TO_M],
    precision: 'f32',
    reversedZ: false,
  });
  return {
    isReady: true,
    slabs: [slab(NEAR0), slab(COSMO)],
    canvasSize: { width: 100, height: 80 },
    drawCamPos: [0, 0, 5] as Readonly<[number, number, number]>,
  } as unknown as FrameView;
}

/**
 * `makeCtx()` plus body-slab rows appended at indices 2, 3, … — matching
 * `deriveSlabs`' real layout. Built with `makeSlab` overrides per the fixture
 * convention (see `executeFrame.test.ts`'s twin), rather than a hand literal.
 */
function makeBodyCtx(bodyIds: readonly string[]): FrameView {
  const base = makeCtx();
  const bodySlabs: Slab[] = bodyIds.map((bodyId, i) =>
    makeSlab({ index: i + 2, frame: { kind: 'body-m', hostId: asSceneBodyId(bodyId) } }),
  );
  return { ...base, slabs: [...base.slabs, ...bodySlabs] };
}

/**
 * The program resolves a pass's slab by NAME, through `passSlabOf(FRAME_ORDER)`
 * — so a fake pass borrows the name of a real pass drawn on the slab it wants.
 * Which real name is arbitrary; nothing else in the program reads it, and two
 * fakes sharing one borrowed name resolve to the same slab, as intended.
 */
function borrowedName(slab: number | 'body'): string {
  if (slab === 'body') return 'earth';
  return slab === COSMO ? 'point-sprites' : 'star-catalog';
}

/**
 * A fake pass. Omit `drawPick` to model a non-pickable pass. Pass
 * `pickEnabled` to model a pass whose pick gate diverges from its draw gate
 * (planetsPass's flat ∪ textured, the Earth caption stamp).
 */
function makeContentPass(opts: {
  slab: number | 'body';
  enabled: boolean;
  pickEnabled?: boolean;
  pickRenderers?: ContentPass['pickRenderers'];
  pickTarget?: 'overlay';
  drawPick?: ContentPass['drawPick'];
}): ContentPass {
  return {
    name: borrowedName(opts.slab),
    drawRenderers: () => ({}),
    enabled: () => opts.enabled,
    draw: vi.fn(),
    ...(opts.pickEnabled !== undefined ? { pickEnabled: () => opts.pickEnabled } : {}),
    pickRenderers: opts.pickRenderers ?? (() => ({})),
    ...(opts.pickTarget !== undefined ? { pickTarget: opts.pickTarget } : {}),
    ...(opts.drawPick ? { drawPick: opts.drawPick } : {}),
  } as ContentPass;
}

// A fake device: records texture allocations + pass descriptors, and drives
// pick() to completion (staging buffers have mapAsync / getMappedRange /
// unmap). `stagingValueForLabel` supplies the raw u32 each slab's staging
// buffer reads back; `mapAsyncImpl` lets a test defer the readback.
function makeDevice(
  config: {
    stagingValueForLabel?: (label: string) => number;
    mapAsyncImpl?: () => Promise<void>;
  } = {},
) {
  const createTextureCalls: Array<{
    format: GPUTextureFormat;
    label?: string;
    size: { width: number; height: number };
  }> = [];
  const passDescriptors: Array<Record<string, unknown>> = [];
  const copyOrigins: Array<{ x: number; y: number; z: number }> = [];
  const landCompiles: (() => void)[] = [];
  let commandEncoderCount = 0;
  let copyCount = 0;

  const makePass = () => ({
    setPipeline: vi.fn(),
    setBindGroup: vi.fn(),
    setVertexBuffer: vi.fn(),
    draw: vi.fn(),
    end: vi.fn(),
  });

  const device = {
    createTexture: vi.fn(
      (desc: {
        format: GPUTextureFormat;
        label?: string;
        size: { width: number; height: number };
      }) => {
        createTextureCalls.push({ format: desc.format, label: desc.label, size: desc.size });
        // `__label` lets a test correlate a returned GPUTexture back to its slab
        // (pick:cosmo-target / pick:near0-target) — used to assert far→near order.
        return {
          createView: () => ({}),
          destroy: vi.fn(),
          width: desc.size.width,
          height: desc.size.height,
          __label: desc.label,
        };
      },
    ),
    createBuffer: vi.fn((desc?: { label?: string }) => {
      const label = desc?.label ?? '';
      return {
        mapAsync: vi.fn(config.mapAsyncImpl ?? (() => Promise.resolve())),
        getMappedRange: vi.fn(
          () =>
            new Uint32Array([config.stagingValueForLabel ? config.stagingValueForLabel(label) : 0])
              .buffer,
        ),
        unmap: vi.fn(),
        destroy: vi.fn(),
        __label: label,
      };
    }),
    createCommandEncoder: vi.fn(() => {
      commandEncoderCount++;
      return {
        beginRenderPass: vi.fn((desc: Record<string, unknown>) => {
          passDescriptors.push(desc);
          return makePass();
        }),
        copyTextureToBuffer: vi.fn((source: { origin: { x: number; y: number; z: number } }) => {
          copyCount++;
          copyOrigins.push(source.origin);
        }),
        finish: vi.fn(() => ({})),
      };
    }),
    queue: { submit: vi.fn() },
    // Pipeline creation for `pickRenderers`: stubs, with the compile held until a test lands it.
    createShaderModule: vi.fn(() => ({ getCompilationInfo: async () => ({ messages: [] }) })),
    createBindGroupLayout: vi.fn(() => ({})),
    createPipelineLayout: vi.fn(() => ({})),
    createRenderPipelineAsync: vi.fn(
      () =>
        new Promise<object>((resolve) => {
          landCompiles.push(() => resolve({}));
        }),
    ),
  };

  return {
    landCompiles: () => landCompiles.splice(0).forEach((land) => land()),
    device: device as unknown as GPUDevice,
    createTextureCalls,
    passDescriptors,
    copyOrigins,
    getCommandEncoderCount: () => commandEncoderCount,
    getCopyCount: () => copyCount,
  };
}

/** A state whose only pick-relevant substance is the timing service. */
function makeState(descriptorFor: () => GPURenderPassTimestampWrites | undefined): EngineState {
  return {
    gpu: { timingService: { descriptorFor: vi.fn(descriptorFor) } },
  } as unknown as EngineState;
}

// ── Tests ─────────────────────────────────────────────────────────────────

describe('createPickProgram', () => {
  it('returns null while a readback is in flight', async () => {
    // A single staging buffer per slab; a second pick before the first
    // mapAsync resolves would map an already-mapped buffer. The inFlight
    // guard makes the second call bail immediately with null.
    let resolveFirst!: () => void;
    const firstMap = new Promise<void>((res) => {
      resolveFirst = res;
    });
    const { device } = makeDevice({ mapAsyncImpl: () => firstMap });
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    const first = program.pick(10, 10); // hangs at mapAsync
    const second = await program.pick(10, 10); // second is guarded → null
    expect(second).toBeNull();

    resolveFirst();
    expect(await first).toBeNull(); // raw 0 → background
  });

  it('returns null with no enabled pickable layer — no encoder created', async () => {
    // A disabled pickable layer + an enabled non-pickable layer: neither
    // survives the `drawPick && enabled` filter, so pick bails before
    // touching the GPU.
    const { device, getCommandEncoderCount } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [
      makeContentPass({
        slab: COSMO,
        enabled: false,
        drawPick: vi.fn(),
      }),
      makeContentPass({ slab: COSMO, enabled: true }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    expect(await program.pick(10, 10)).toBeNull();
    expect(getCommandEncoderCount()).toBe(0);
  });

  it('runs drawPick only for enabled pickable layers, in registry order', async () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const callLog: string[] = [];
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: () => callLog.push('a') }),
      // enabled but no drawPick — skipped.
      makeContentPass({ slab: COSMO, enabled: true }),
      // pickable but disabled — skipped.
      makeContentPass({
        slab: COSMO,
        enabled: false,
        drawPick: () => callLog.push('c'),
      }),
      makeContentPass({ slab: COSMO, enabled: true, drawPick: () => callLog.push('d') }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10, 10);
    expect(callLog).toEqual(['a', 'd']);
  });

  it('pick skips a pass whose pick pipeline is compiling', async () => {
    const { device, landCompiles } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());
    const spec = trivialPipelineSpec('pick-row');
    const drawPick = vi.fn();
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes: [
        makeContentPass({
          slab: COSMO,
          enabled: true,
          drawPick,
          pickRenderers: () => ({
            row: { label: 'pick', specs: { pick: spec } } as unknown as Renderer,
          }),
        }),
      ],
    });

    // Compiling: the pass is skipped, so the click misses.
    expect(await program.pick(10, 10)).toBeNull();
    expect(drawPick).not.toHaveBeenCalled();

    landCompiles();
    await renderPipeline(device, spec);
    await program.pick(10, 10);
    expect(drawPick).toHaveBeenCalledTimes(1);
  });

  it('admits a layer whose pickEnabled widens its enabled gate (pick set ⊃ draw set)', async () => {
    // The Bug A seam: a layer disabled for DRAW (enabled:false) but pickEnabled:true
    // must STILL be recorded into the pick pass — planetsPass's textured-only frame
    // is the real case (pick = flat ∪ textured, draw = flat), and bodyGlintsPass's
    // Earth-stamp-only frame the other. A layer with only enabled:false (no
    // pickEnabled) stays excluded, so the program falls back to `enabled` per layer.
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const callLog: string[] = [];
    const passes = [
      makeContentPass({
        slab: COSMO,
        enabled: false,
        pickEnabled: true,
        drawPick: () => callLog.push('pick-wider'),
      }),
      makeContentPass({
        slab: COSMO,
        enabled: false,
        drawPick: () => callLog.push('draw-off'),
      }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10, 10);
    // Only the pickEnabled layer is admitted; the enabled-only-false layer is not.
    expect(callLog).toEqual(['pick-wider']);
  });

  it('decodes the cosmo texel readback via unpackPick', async () => {
    // raw = (sourceCode << SELECTION_SOURCE_SHIFT) | (localIdx + PICK_SENTINEL_OFFSET);
    // unpackPick strips the offset and splits the fields.
    const raw = ((3 << SELECTION_SOURCE_SHIFT) | (42 + PICK_SENTINEL_OFFSET)) >>> 0;
    const { device } = makeDevice({ stagingValueForLabel: () => raw });
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    expect(await program.pick(10, 10)).toEqual({ sourceCode: 3, localIdx: 42 });
  });

  it('resolves across slabs with frontmostPick (near hit wins)', async () => {
    // Two pickable layers on two slabs; both textures hit. Because slabs fold
    // near→far and index 0 (NEAR0) is nearest, the near hit claims the pixel
    // even though the cosmological slab also drew something under the cursor.
    const nearRaw = ((5 << SELECTION_SOURCE_SHIFT) | (10 + PICK_SENTINEL_OFFSET)) >>> 0;
    const cosmoRaw = ((2 << SELECTION_SOURCE_SHIFT) | (7 + PICK_SENTINEL_OFFSET)) >>> 0;
    const { device } = makeDevice({
      stagingValueForLabel: (label) => (label.includes('near0') ? nearRaw : cosmoRaw),
    });
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    expect(await program.pick(10, 10)).toEqual({ sourceCode: 5, localIdx: 10 });
  });

  it("groups a 'body' layer into every body slab", async () => {
    // A 'body' layer has no single fixed slabIndex — Task 7 widens
    // `pickablesBySlab` to contribute it to every `body-m` row in `ctx.slabs`,
    // the same expansion `executeFrame` applies to the visual program. Two
    // body-m rows (indices 2, 3) → two pick passes, one drawPick call each —
    // but ONE shared r32uint target (B1 fix: `pick()` reads a single texel per
    // row, so every body row reuses the same texture instead of
    // retaining one pair per row; see the B1 growth test below).
    const { device, createTextureCalls } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));

    const callLog: string[] = [];
    const passes = [
      makeContentPass({
        slab: 'body',
        enabled: true,
        drawPick: () => callLog.push('body-pick'),
      }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10, 10);
    expect(callLog).toEqual(['body-pick', 'body-pick']);
    expect(createTextureCalls.filter((c) => c.format === 'r32uint')).toHaveLength(1);
  });

  describe('B1 — bounded pick-texture memory across many body rows', () => {
    it('pick() shares ONE target across every body row and never grows across repeated calls', async () => {
      const { device, createTextureCalls } = makeDevice();
      const bodyIds = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus'];
      vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(bodyIds));

      const callLog: string[] = [];
      const passes = [
        makeContentPass({
          slab: 'body',
          enabled: true,
          drawPick: () => callLog.push('draw'),
        }),
      ];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      await program.pick(10, 10);
      expect(callLog).toHaveLength(bodyIds.length); // every row still draws

      // ONE shared colour+depth pair for all six body rows — not one pair per
      // row, which is what regressed to ≈500 MB on a Retina six-body scene
      // (branch-review B1).
      expect(createTextureCalls.filter((c) => c.format === 'r32uint')).toHaveLength(1);
      expect(createTextureCalls.filter((c) => c.format === 'depth32float')).toHaveLength(1);

      // A second pick at another cursor reuses the cached pair —
      // zero NEW textures, regardless of body-row count.
      await program.pick(20, 20);
      expect(createTextureCalls.filter((c) => c.format === 'r32uint')).toHaveLength(1);
      expect(createTextureCalls.filter((c) => c.format === 'depth32float')).toHaveLength(1);
    });

    it('destroy() releases the shared body target', async () => {
      const { device } = makeDevice();
      vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));
      const passes = [makeContentPass({ slab: 'body', enabled: true, drawPick: vi.fn() })];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      await program.pick(10, 10);
      const created = (device.createTexture as ReturnType<typeof vi.fn>).mock.results.map(
        (r) => r.value as { destroy: ReturnType<typeof vi.fn> },
      );
      expect(created.length).toBeGreaterThan(0);

      program.destroy();
      for (const tex of created) {
        expect(tex.destroy).toHaveBeenCalledTimes(1);
      }
    });

    it("renderForDebug reuses each body row's target across calls at the same viewport size (no churn)", () => {
      // Unlike pick(), the debug overlay needs every active row's FULL raster
      // alive SIMULTANEOUSLY, so body rows can't share one texture here — but
      // a row that's still present next call reuses its own target instead of
      // being torn down and reallocated (N1: that used to be ~370 MB/frame
      // churn with the pick-buffer overlay on).
      const { device, createTextureCalls } = makeDevice();
      vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));
      const passes = [makeContentPass({ slab: 'body', enabled: true, drawPick: vi.fn() })];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      const first = program.renderForDebug() as unknown as ReadonlyArray<{
        destroy: ReturnType<typeof vi.fn>;
      }>;
      expect(first).toHaveLength(2); // one colour texture per active body row
      expect(createTextureCalls.filter((c) => c.format === 'r32uint')).toHaveLength(2);

      const second = program.renderForDebug();
      // Same two rows touched again — reused, not recreated: no new textures,
      // no destroys, same texture objects returned.
      expect(createTextureCalls.filter((c) => c.format === 'r32uint')).toHaveLength(2);
      for (const tex of first) {
        expect(tex.destroy).not.toHaveBeenCalled();
      }
      expect(second).toEqual(first);
    });

    it("renderForDebug destroys a body row's target once that row stops appearing", () => {
      // The eviction half of N1: a row present last call but absent this call
      // (its body left the frame, or its pick gate closed) must have its
      // texture pair destroyed rather than retained forever.
      const { device, createTextureCalls } = makeDevice();
      const passes = [makeContentPass({ slab: 'body', enabled: true, drawPick: vi.fn() })];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));
      const first = program.renderForDebug() as unknown as ReadonlyArray<{
        destroy: ReturnType<typeof vi.fn>;
        __label?: string;
      }>;
      expect(first).toHaveLength(2);
      const earthTarget = first.find((t) => t.__label?.includes('[2]'))!;
      const marsTarget = first.find((t) => t.__label?.includes('[3]'))!;

      // Mars's row (index 3) is gone next call; earth's (index 2) stays.
      vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth']));
      program.renderForDebug();

      expect(earthTarget.destroy).not.toHaveBeenCalled(); // reused
      expect(marsTarget.destroy).toHaveBeenCalledTimes(1); // evicted
      // No new r32uint texture needed — earth's is reused, mars's is just dropped.
      expect(createTextureCalls.filter((c) => c.format === 'r32uint')).toHaveLength(2);
    });
  });

  // Each pass copies its texel out before the next pass clears, so every slab
  // can share one colour texture and one depth per format.
  it('pick() shares one colour texture and one depth texture per format across every slab', async () => {
    const { device, createTextureCalls } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, pickTarget: 'overlay', drawPick: vi.fn() }),
      makeContentPass({ slab: 'body', enabled: true, drawPick: vi.fn() }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10, 10);

    const formats = createTextureCalls.map((c) => c.format).sort();
    expect(formats).toEqual(['depth24plus', 'depth32float', 'r32uint']);
  });

  it('pick() allocates only 1×1 pick textures', async () => {
    const { device, createTextureCalls } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth']));
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: 'body', enabled: true, drawPick: vi.fn() }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10.7, 20.2);

    expect(createTextureCalls.length).toBeGreaterThan(0);
    for (const call of createTextureCalls) expect(call.size).toEqual({ width: 1, height: 1 });
  });

  it('pick() copies texel (0, 0) of every pass', async () => {
    const { device, copyOrigins } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(42, 33);

    expect(copyOrigins).toEqual([
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ]);
  });

  it('pick() hands every drawPick a view windowed to the cursor pixel', async () => {
    const { device } = makeDevice();
    // Distinct, non-zero projections per slab, so an uncropped vp cannot pass.
    const base = makeCtx();
    const ctx = {
      ...base,
      slabs: [
        { ...base.slabs[NEAR0]!, vp: mat4d.translation([1, 2, 3]) as Float64Array },
        { ...base.slabs[COSMO]!, vp: mat4d.scaling([2, 3, 4]) as Float64Array },
      ],
    } as FrameView;
    vi.mocked(pickFrameContext).mockReturnValue(ctx);
    const received: Array<{ slabIndex: number; view: SlabView }> = [];
    const recordAs =
      (slabIndex: number): ContentPass['drawPick'] =>
      (_pass, view) =>
        received.push({ slabIndex, view });
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: recordAs(COSMO) }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: recordAs(NEAR0) }),
      // The overlay group borrows NEAR0's view.
      makeContentPass({
        slab: NEAR0,
        enabled: true,
        pickTarget: 'overlay',
        drawPick: recordAs(NEAR0),
      }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10.7, 20.2);

    const cursorWindow = { originPx: [10, 20], sizePx: [1, 1] } as SlabView['window'];
    expect(received).toHaveLength(3);
    for (const { slabIndex, view } of received) {
      expect(view.window).toEqual(cursorWindow);
      expect(view.viewportPx).toEqual([1, 1]);
      const expected = windowedSlabView(slabViewOf(ctx, slabIndex), cursorWindow, [
        CANVAS.width,
        CANVAS.height,
      ]);
      expect(view.vp).toEqual(expected.vp);
    }
  });

  it('pick() gates passes on the whole-canvas view', async () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());
    const gatedViews: SlabView[] = [];
    const pass = {
      ...makeContentPass({ slab: COSMO, enabled: false, drawPick: vi.fn() }),
      pickEnabled: (_state: EngineState, _ctx: FrameView, view: SlabView) => {
        gatedViews.push(view);
        return true;
      },
    } as ContentPass;
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes: [pass],
    });

    await program.pick(10, 20);

    expect(gatedViews).toHaveLength(1);
    expect(gatedViews[0]!.window.sizePx).toEqual([CANVAS.width, CANVAS.height]);
    expect(gatedViews[0]!.viewportPx).toEqual([CANVAS.width, CANVAS.height]);
  });

  it('pick() clamps the cursor window inside the canvas', async () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());
    const windows: SlabView['window'][] = [];
    const passes = [
      makeContentPass({
        slab: COSMO,
        enabled: true,
        drawPick: (_pass, view) => windows.push(view.window),
      }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(CANVAS.width + 5, -3);

    expect(windows).toEqual([{ originPx: [CANVAS.width - 1, 0], sizePx: [1, 1] }]);
  });

  it('renderForDebug hands whole-canvas views', () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());
    const views: SlabView[] = [];
    const record: ContentPass['drawPick'] = (_pass, view) => views.push(view);
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: record }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: record }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    program.renderForDebug();

    expect(views).toHaveLength(2);
    for (const view of views) {
      expect(view.window.sizePx).toEqual([CANVAS.width, CANVAS.height]);
    }
  });

  it("renderForDebug rasterises into its own targets, never pick()'s shared one", async () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());
    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10, 10);
    const shared = (device.createTexture as ReturnType<typeof vi.fn>).mock.results[0]!.value;
    const debug = program.renderForDebug();

    expect(debug).toHaveLength(2);
    expect(new Set(debug).size).toBe(2);
    expect(debug).not.toContain(shared);
  });

  it('never allocates pick:near0 at N=1 (no slab-0 pickable layer → one target)', async () => {
    // Only the cosmological slab has a pickable layer, so only pick:cosmo is
    // allocated: exactly one r32uint colour target, and no depth32float (the
    // near0 depth format) is ever created.
    const { device, createTextureCalls } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    await program.pick(10, 10);

    const colourTargets = createTextureCalls.filter((c) => c.format === 'r32uint');
    expect(colourTargets).toHaveLength(1);
    expect(createTextureCalls.some((c) => c.format === 'depth32float')).toBe(false);
  });

  it('threads the pick timing descriptor into the pass', async () => {
    const sentinel = { __timing: 'pick' } as unknown as GPURenderPassTimestampWrites;
    const state = makeState(() => sentinel);
    const { device, passDescriptors } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() })];
    const program = createPickProgram({ device, canvas: CANVAS, state, passes });

    await program.pick(10, 10);

    const descriptorFor = state.gpu.timingService.descriptorFor as ReturnType<typeof vi.fn>;
    expect(descriptorFor).toHaveBeenCalledWith('pick');
    // The cosmological pass carries the descriptor; the pass also clears the
    // colour target to 0 and the depth to 1 (the pick occlusion contract).
    const cosmoPass = passDescriptors.find((d) => d.timestampWrites === sentinel);
    expect(cosmoPass).toBeDefined();
    const colour = (cosmoPass!.colorAttachments as Array<Record<string, unknown>>)[0]!;
    expect(colour.clearValue).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(colour.loadOp).toBe('clear');
    const depth = cosmoPass!.depthStencilAttachment as Record<string, unknown>;
    expect(depth.depthClearValue).toBe(1.0);
  });

  it('renderForDebug records the same draws without readback and ignores inFlight', async () => {
    // A hanging pick keeps the program's inFlight guard set; renderForDebug
    // must still record the pickable draws and return the pick texture — it
    // never touches the staging buffers the guard protects.
    let resolveFirst!: () => void;
    const firstMap = new Promise<void>((res) => {
      resolveFirst = res;
    });
    const { device, getCopyCount } = makeDevice({ mapAsyncImpl: () => firstMap });
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const drawPick = vi.fn();
    const passes = [makeContentPass({ slab: COSMO, enabled: true, drawPick })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    const inFlightPick = program.pick(10, 10); // hangs at mapAsync
    expect(drawPick).toHaveBeenCalledTimes(1);
    const copiesAfterPick = getCopyCount();

    const debugTextures = program.renderForDebug();
    expect(debugTextures).toHaveLength(1);
    // The debug recording replays the same drawPick — no extra readback.
    expect(drawPick).toHaveBeenCalledTimes(2);
    expect(getCopyCount()).toBe(copiesAfterPick); // renderForDebug issues no copyTextureToBuffer

    resolveFirst();
    await inFlightPick;
  });

  it('renderForDebug returns the NEAR0 texture when only a NEAR0 pickable is enabled', () => {
    // The regression the old COSMO-only filter caused: a star / Milky-Way pick
    // lives on NEAR0, and the debug overlay used to skip it entirely. With no
    // COSMO pickable enabled, renderForDebug must still return the NEAR0 slab's
    // pick texture (length 1) rather than an empty array.
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    const textures = program.renderForDebug() as ReadonlyArray<{ __label?: string }>;
    expect(textures).toHaveLength(1);
    expect(textures[0]!.__label).toBe('pick:near0-target');
  });

  it('renderForDebug returns every enabled slab far→near', () => {
    // Both slabs have an enabled pickable. renderForDebug returns their pick
    // textures ordered FAR → NEAR so the overlay paints far first and near on
    // top — the same near-wins occlusion frontmostPick folds for hover/click.
    // NEAR0 (index 0) is nearest, COSMO (index 1) is farther, so the returned
    // order is [cosmo, near0].
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [
      makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
      makeContentPass({ slab: NEAR0, enabled: true, drawPick: vi.fn() }),
    ];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    const textures = program.renderForDebug() as ReadonlyArray<{ __label?: string }>;
    expect(textures.map((t) => t.__label)).toEqual(['pick:cosmo-target', 'pick:near0-target']);
  });

  it('renderForDebug returns an empty array when no slab has an enabled pickable', () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeCtx());

    const passes = [makeContentPass({ slab: COSMO, enabled: false, drawPick: vi.fn() })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    expect(program.renderForDebug()).toEqual([]);
  });

  describe('slab fold order (near→far by real distance, not slab index)', () => {
    // The regression: `pickablesBySlab` used to sort by raw numeric slab
    // index, so NEAR0(0) always folded before any body row(2+) and COSMO(1)
    // could even land ahead of a body row — regardless of which was actually
    // nearer the camera. See pick-stars-investigation.md.
    function makeNearBodyCtx(): FrameView {
      const base = makeCtx(); // NEAR0 distanceRangeM[0] = 0.01 Mpc (in metres)
      const nearBody = makeSlab({
        index: 2,
        frame: { kind: 'body-m', hostId: asSceneBodyId('mars') },
        // Genuinely nearer than NEAR0's bracket above.
        distanceRangeM: [0.0001 * SCALE_UNITS.MPC_TO_M, 0.0005 * SCALE_UNITS.MPC_TO_M],
      });
      return { ...base, slabs: [...base.slabs, nearBody] };
    }

    it('draws a nearer body row before NEAR0, and COSMO always last', async () => {
      const { device } = makeDevice();
      vi.mocked(pickFrameContext).mockReturnValue(makeNearBodyCtx());

      const callLog: string[] = [];
      const passes = [
        makeContentPass({
          slab: NEAR0,
          enabled: true,
          drawPick: () => callLog.push('near0'),
        }),
        makeContentPass({
          slab: COSMO,
          enabled: true,
          drawPick: () => callLog.push('cosmo'),
        }),
        makeContentPass({
          slab: 'body',
          enabled: true,
          drawPick: () => callLog.push('body'),
        }),
      ];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      await program.pick(10, 10);
      expect(callLog).toEqual(['body', 'near0', 'cosmo']);
    });

    it('resolves a body row pick hit over COSMO even though COSMO has the smaller slab index', async () => {
      // No NEAR0 candidate here, so the two staging labels stay unambiguous
      // ('pick:near0' == the body row, 'pick:cosmo' == COSMO) — this proves
      // the FINAL decoded value, not just draw order, tracks real distance.
      const bodyRaw = ((5 << SELECTION_SOURCE_SHIFT) | (10 + PICK_SENTINEL_OFFSET)) >>> 0;
      const cosmoRaw = ((2 << SELECTION_SOURCE_SHIFT) | (7 + PICK_SENTINEL_OFFSET)) >>> 0;
      const { device } = makeDevice({
        stagingValueForLabel: (label) => (label.includes('cosmo') ? cosmoRaw : bodyRaw),
      });
      vi.mocked(pickFrameContext).mockReturnValue(makeNearBodyCtx());

      const passes = [
        makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() }),
        makeContentPass({ slab: 'body', enabled: true, drawPick: vi.fn() }),
      ];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      expect(await program.pick(10, 10)).toEqual({ sourceCode: 5, localIdx: 10 });
    });

    it('sorts an unresolved NEAR0 range unknown-far, not nearest (Sun-disabled edge case)', async () => {
      // No star sphere resolved this frame (starSphereRangeM null, slabs.ts) —
      // must not let NEAR0 sort as nearest again.
      const base = makeCtx();
      const unresolvedNear0 = { ...base.slabs[0]!, distanceRangeM: null };
      const body = makeSlab({ index: 2, frame: { kind: 'body-m', hostId: asSceneBodyId('mars') } });
      vi.mocked(pickFrameContext).mockReturnValue({
        ...base,
        slabs: [unresolvedNear0, base.slabs[1]!, body],
      });
      const { device } = makeDevice();

      const callLog: string[] = [];
      const passes = [
        makeContentPass({
          slab: NEAR0,
          enabled: true,
          drawPick: () => callLog.push('near0'),
        }),
        makeContentPass({
          slab: 'body',
          enabled: true,
          drawPick: () => callLog.push('body'),
        }),
      ];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      await program.pick(10, 10);
      expect(callLog).toEqual(['body', 'near0']);
    });

    it('folds an overlay stamp ahead of a body row, while a NEAR0 hit still loses to it', async () => {
      // A body caption composites onto the swap chain after the body rows are
      // resolved, so where it draws over another body's disc it must take the
      // click — no distance key can say that, since the caption's subject and
      // the disc it covers are different rows. The NEAR0 star/MW picks keep
      // losing to the nearer body row in the same fold.
      const captionRaw = ((9 << SELECTION_SOURCE_SHIFT) | (3 + PICK_SENTINEL_OFFSET)) >>> 0;
      const bodyRaw = ((5 << SELECTION_SOURCE_SHIFT) | (10 + PICK_SENTINEL_OFFSET)) >>> 0;
      const { device } = makeDevice({
        stagingValueForLabel: (label) => (label.includes('overlay') ? captionRaw : bodyRaw),
      });
      vi.mocked(pickFrameContext).mockReturnValue(makeNearBodyCtx());

      const callLog: string[] = [];
      const passes = [
        makeContentPass({
          slab: NEAR0,
          enabled: true,
          pickTarget: 'overlay',
          drawPick: () => callLog.push('caption'),
        }),
        makeContentPass({
          slab: NEAR0,
          enabled: true,
          drawPick: () => callLog.push('near0'),
        }),
        makeContentPass({
          slab: 'body',
          enabled: true,
          drawPick: () => callLog.push('body'),
        }),
      ];
      const program = createPickProgram({
        device,
        canvas: CANVAS,
        state: makeState(() => undefined),
        passes,
      });

      expect(await program.pick(10, 10)).toEqual({ sourceCode: 9, localIdx: 3 });
      expect(callLog).toEqual(['caption', 'body', 'near0']);
    });
  });

  it('calls beginBodyPickSubmit ONCE per pick(), before any pass is recorded', async () => {
    // The pick-clobber regression: a submit now spans multiple passes (one per
    // body-m slab row). `beginSubmit()` must reset the sphere/point slot
    // cursors exactly once, before the FIRST drawPick of the submit — not once
    // per pass (that reset the cursor mid-submit and collapsed every sphere
    // pick onto the last row's bytes; see bodyPickRenderer's module header).
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));

    const callLog: string[] = [];
    const beginSubmit = vi.mocked(beginBodyPickSubmit);
    beginSubmit.mockClear();
    beginSubmit.mockImplementation(() => void callLog.push('beginSubmit'));
    const passes = [
      makeContentPass({
        slab: 'body',
        enabled: true,
        drawPick: () => callLog.push('drawPick'),
      }),
    ];
    const state = {
      gpu: {
        timingService: { descriptorFor: vi.fn(() => undefined) },
        bodyPickRenderer: {},
      },
    } as unknown as EngineState;
    const program = createPickProgram({ device, canvas: CANVAS, state, passes });

    await program.pick(10, 10);
    expect(beginSubmit).toHaveBeenCalledTimes(1);
    // beginSubmit precedes BOTH body-m row draws (two rows this submit).
    expect(callLog).toEqual(['beginSubmit', 'drawPick', 'drawPick']);
  });

  it('renderForDebug also calls beginBodyPickSubmit once, before recording', () => {
    const { device } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(makeBodyCtx(['earth', 'mars']));

    const callLog: string[] = [];
    const beginSubmit = vi.mocked(beginBodyPickSubmit);
    beginSubmit.mockClear();
    beginSubmit.mockImplementation(() => void callLog.push('beginSubmit'));
    const passes = [
      makeContentPass({
        slab: 'body',
        enabled: true,
        drawPick: () => callLog.push('drawPick'),
      }),
    ];
    const state = {
      gpu: {
        timingService: { descriptorFor: vi.fn(() => undefined) },
        bodyPickRenderer: {},
      },
    } as unknown as EngineState;
    const program = createPickProgram({ device, canvas: CANVAS, state, passes });

    program.renderForDebug();
    expect(beginSubmit).toHaveBeenCalledTimes(1);
    expect(callLog).toEqual(['beginSubmit', 'drawPick', 'drawPick']);
  });

  it('returns null when the engine is not ready to pick', async () => {
    const { device, getCommandEncoderCount } = makeDevice();
    vi.mocked(pickFrameContext).mockReturnValue(null);

    const passes = [makeContentPass({ slab: COSMO, enabled: true, drawPick: vi.fn() })];
    const program = createPickProgram({
      device,
      canvas: CANVAS,
      state: makeState(() => undefined),
      passes,
    });

    expect(await program.pick(10, 10)).toBeNull();
    expect(getCommandEncoderCount()).toBe(0);
  });
});
