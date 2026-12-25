import { fake } from '../../../../helpers/fake';
/**
 * galaxyPointSpritesPass — the selection packing, the handed per-catalog value
 * and the SlabView threading, all
 * against stub state + ctx with no GPU device.
 */

import { POINT_STRIDE } from '../../../../../src/layers/galaxyCatalog/pointSprites/data/galaxyPointVertexLayout.constants';
import { describe, it, expect, vi } from 'vitest';
import type { Mat4 } from 'wgpu-matrix';

vi.mock(
  '../../../../../src/layers/galaxyCatalog/pointSprites/render/draw/drawGalaxyPoints',
  () => ({
    drawGalaxyPoints: vi.fn(),
  }),
);
vi.mock('../../../../../src/layers/galaxyCatalog/pointSprites/render/draw/drawGalaxyPick', () => ({
  drawGalaxyPick: vi.fn(),
}));

import { drawGalaxyPoints } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/draw/drawGalaxyPoints';
import { drawGalaxyPick } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/draw/drawGalaxyPick';
import { packSelection } from '../../../../../src/data/selectionEncoding';
import { BiasMode } from '../../../../../src/data/galaxyCatalog/biasMode';
import { DEFAULT_GALAXY_PROVENANCE } from '../../../../../src/layers/galaxyCatalog/state/defaults';
import { galaxyPointSpritesPass } from '../../../../../src/layers/galaxyCatalog/pointSprites/passes/galaxyPointSpritesPass';
import type { GalaxyCatalogRuntime } from '../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogRuntime';
import { COSMO, slabViewOf } from '../../../../../src/services/engine/frame/slabs';
import { makeCosmoSlab } from '../../../../fixtures/makeCosmoSlab';
import { makeGalaxyCatalogItems } from '../../../../fixtures/makeGalaxyCatalogItems';
import { makeGalaxyCatalogFade } from '../../../../fixtures/makeGalaxyCatalogFade';
import { makeGalaxyCatalog } from '../../../../fixtures/makeGalaxyCatalog';
import { galaxyRowRuntime } from '../../../../support/layerPickCodes';
import { testPickCode } from '../../../../support/testPickCode';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { OrbitCamera } from '../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { SelectionRefBase } from '../../../../../src/@types/engine/selection/SelectionRefBase';

function makeCam(): OrbitCamera {
  return {
    target: [0, 0, 0] as unknown as Float32Array,
    distance: 5,
    yaw: 0,
    pitch: 0,
    fovYRad: (60 * Math.PI) / 180,
    aspect: 16 / 9,
    near: 0.001,
    far: 10000,
    position: new Float32Array([0, 0, 5]),
  } as unknown as OrbitCamera;
}

/**
 * `slabs` carries a real cosmological row (built from this ctx's own `vp`) so
 * `slabViewOf(ctx, COSMO)` — the same resolution the production encoders
 * perform once per frame — works against these fixtures without a bespoke
 * double.
 */
function makeCtx(overrides: { drawCamPos?: Readonly<[number, number, number]> } = {}): FrameView {
  const cam = makeCam();
  const vp = new Float32Array(16) as unknown as Mat4;
  const cosmoSlab: Slab = makeCosmoSlab({ vp: Float64Array.from(vp as unknown as Float32Array) });
  return fake<FrameView>({
    snapshot: {
      isReady: true,
      nowMs: 0,
      simDays: 0,
      focusBlend: 0,
      focus: {
        center: [0, 0, 0] as Readonly<[number, number, number]>,
        apparentRadiusMpc: 1,
        physicalRadiusMpc: 0,
        blend: 0,
      },
      renderTargets: { viewOf: vi.fn(() => ({}) as GPUTextureView) } as any,
      renderedTargets: new Set<string>(),
    },
    viewSlot: 0,
    viewKind: 'frame',
    cam,
    vp,
    slabs: [cosmoSlab, cosmoSlab],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, 5] as Readonly<[number, number, number]>,
    drawPxPerRad: 720 / (2 * Math.tan(cam.fovYRad / 2)),
    // Nothing here reads bodyPose.
    bodyPose: () => null,
    ...overrides,
  });
}

const FULL = makeGalaxyCatalogFade();

const STATE_STUB = fake<EngineState>({ gpu: {} });

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

const SETTINGS_STUB = {
  galaxyCatalogs: {
    items: makeGalaxyCatalogItems(),
    sizePx: 2.5,
    brightness: 1.0,
    provenance: DEFAULT_GALAXY_PROVENANCE,
    depthFade: true,
  },
  bias: {
    mode: BiasMode.None,
    absMagLimit: -19,
  },
} as unknown as EngineState['settings'];

// The selection row's reads: one SDSS catalog.
const ROW_RUNTIME = galaxyRowRuntime(
  { catalogs: new Map([['sdss', makeGalaxyCatalog(64)]]) },
  testPickCode('galaxyCatalog'),
);

// The pass closes over its Layer's runtime, so the draw spy rides a runtime
// stub while the settings/selection reads stay on the `state` argument.
function makeStateWithRenderer(
  overrides: Partial<EngineState> = {},
  loaded: readonly string[] = [],
): {
  state: EngineState;
  runtime: GalaxyCatalogRuntime;
  drawSpy: ReturnType<typeof vi.fn>;
  drawPointsSpy: ReturnType<typeof vi.fn>;
} {
  const drawSpy = vi.mocked(drawGalaxyPoints);
  const drawPointsSpy = vi.mocked(drawGalaxyPick);
  drawSpy.mockClear();
  drawPointsSpy.mockClear();
  const state = {
    ...STATE_STUB,
    selection: { select: null, hover: null, focus: null },
    settings: SETTINGS_STUB,
    ...overrides,
    gpu: { ...STATE_STUB.gpu, ...overrides.gpu },
  } as unknown as EngineState;
  const runtime = {
    ...ROW_RUNTIME,
    focusBindGroup: {} as GPUBindGroup,
    pointRenderer: {
      resources: {
        uploaded: {
          cache: new Map(
            loaded.map((source) => [
              source,
              { vertex: { current: { size: POINT_STRIDE } }, source: {}, fade: {} },
            ]),
          ),
        },
      },
    },
  } as unknown as GalaxyCatalogRuntime;
  return { state, runtime, drawSpy, drawPointsSpy };
}

describe('galaxyPointSpritesPass.draw', () => {
  it('packs the pick code and pick index into the selectedPacked u32', () => {
    const ctx = makeCtx();
    const view = slabViewOf(ctx, COSMO);
    // Selection is sourced from state.selection.select, not the settings stub.
    const { state, runtime, drawSpy } = makeStateWithRenderer({
      selection: {
        select: { type: 'galaxyCatalog', source: 'sdss', index: 42 } as SelectionRefBase,
        hover: null,
        focus: null,
      } as unknown as EngineState['selection'],
    });
    galaxyPointSpritesPass(runtime).draw({
      pass: PASS_STUB,
      view,
      ctx,
      state,
      renderers: { pointRenderer: {} } as never,
      fade: FULL,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawSpy).toHaveBeenCalledTimes(1);
    // Selection lives on arg[3].selectedPacked (the GalaxyPointDrawSettings
    // record).
    // The stamp's word without its `+ PICK_SENTINEL_OFFSET`, under the allocator's code.
    const expected = packSelection(ROW_RUNTIME.pickCodes.pickCodeOf('sdss'), 42);
    const drawSettings = drawSpy.mock.calls[0]![4] as Record<string, unknown>;
    expect(drawSettings.selectedPacked).toBe(expected);
  });

  it('translates null selection to the 0xFFFFFFFF sentinel', () => {
    const ctx = makeCtx();
    const view = slabViewOf(ctx, COSMO);
    const { state, runtime, drawSpy } = makeStateWithRenderer();
    galaxyPointSpritesPass(runtime).draw({
      pass: PASS_STUB,
      view,
      ctx,
      state,
      renderers: { pointRenderer: {} } as never,
      fade: FULL,
      sampled: {},
      sampledDepth: null,
    });
    const drawSettings = drawSpy.mock.calls[0]![4] as Record<string, unknown>;
    expect(drawSettings.selectedPacked).toBe(0xffffffff >>> 0);
  });

  it('hands the per-catalog value to fadeOpacityOf unchanged', () => {
    const { state, runtime, drawSpy } = makeStateWithRenderer();
    const ctx = makeCtx();
    galaxyPointSpritesPass(runtime).draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: { pointRenderer: {} } as never,
      fade: makeGalaxyCatalogFade({ sdss: 0.5, famousGalaxy: 0.25 }),
      sampled: {},
      sampledDepth: null,
    });
    const settings = drawSpy.mock.calls[0]![4] as Record<string, unknown>;
    const fadeOf = settings.fadeOpacityOf as (source: string) => number;
    expect(fadeOf('sdss')).toBe(0.5);
    expect(fadeOf('famousGalaxy')).toBe(0.25);
  });

  it('threads view.vp / view.viewportPx / view.camPos to renderer.draw', () => {
    // It must forward the resolved SlabView, not ctx.vp/ctx.canvasSize.
    const ctx = makeCtx();
    const view = slabViewOf(ctx, COSMO);
    const { state, runtime, drawSpy } = makeStateWithRenderer();
    galaxyPointSpritesPass(runtime).draw({
      pass: PASS_STUB,
      view,
      ctx,
      state,
      renderers: { pointRenderer: {} } as never,
      fade: FULL,
      sampled: {},
      sampledDepth: null,
    });
    const call = drawSpy.mock.calls[0]!;
    expect(call[0]).toBe(PASS_STUB);
    expect(call[2]).toBe(view.vp);
    expect(call[3]).toEqual(view.viewportPx);
    const drawSettings = call[4] as Record<string, unknown>;
    expect(drawSettings.camPosWorld).toEqual(view.camPos);
  });
});

describe('galaxyPointSpritesPass.drawPick', () => {
  it('drawPick picks exactly the catalogs whose handed value is above 0', () => {
    // Pick follows the same value the draw does: SDSS is handed 0.5 and Glade 0,
    // whatever the switches say, so the picker gets SDSS and not Glade.
    const { state, runtime, drawPointsSpy } = makeStateWithRenderer({}, ['sdss', 'glade']);
    const ctx = makeCtx();
    const view = slabViewOf(ctx, COSMO);

    galaxyPointSpritesPass(runtime).drawPick!({
      pass: PASS_STUB,
      view,
      ctx,
      state,
      renderers: { pickRenderer: {} } as never,
      fade: makeGalaxyCatalogFade({ sdss: 0.5, glade: 0 }),
    });
    const passedSources = drawPointsSpy.mock.calls[0]![2] as ReadonlyArray<{ source: number }>;
    expect(passedSources.map((s) => s.source)).toEqual(['sdss']);
  });
});
