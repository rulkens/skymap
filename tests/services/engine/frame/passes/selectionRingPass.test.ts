import { fake } from '../../../../helpers/fake';
import { describe, it, expect, vi } from 'vitest';
import { selectionRingPass } from '../../../../../src/services/engine/frame/passes/selectionRingPass';
import { near0SelectionRingPass } from '../../../../../src/services/engine/frame/passes/near0SelectionRingPass';
import { COSMO, slabViewOf } from '../../../../../src/services/engine/frame/slabs';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { Mat4 } from 'wgpu-matrix';
import type { GalaxyRow } from '../../../../../src/layers/galaxyCatalog/records/@types/GalaxyRow';
import type { StructureInfo } from '../../../../../src/@types/data/structure/StructureInfo';
import { MILKY_WAY_CENTER_WORLD } from '../../../../../src/data/milkyWay/galacticCenter';
import { makeGalaxyRow } from '../../../../fixtures/makeGalaxyRow';
import { makeCosmoSlab } from '../../../../fixtures/makeCosmoSlab';
import { starRowDriver } from '../../../../fixtures/starRowDriver';
import { bodyDriverGeometry } from '../../../../../src/utils/scene/bodyDriverGeometry';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { bodyRowAt } from '../../../../../src/utils/scene/bodyRowAt';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { MILKY_WAY_ROW } from '../../../../fixtures/milkyWayRow';
import { installAppSelectionKinds } from '../../../../support/installAppSelectionKinds';
import type { SelectionRowBase } from '../../../../../src/@types/engine/selection/SelectionRowBase';
import type { StarCatalogSelectionRow } from '../../../../../src/layers/starCatalog/selection/@types/StarCatalogSelectionRow';

vi.mock(
  '../../../../../src/services/gpu/renderers/selectionRing/render/draw/drawSelectionRing',
  () => ({
    // The spy renderer keeps the old method shape; forward the data call to it.
    drawSelectionRing: (
      pass: unknown,
      ring: { draw: (...a: unknown[]) => void },
      ...rest: unknown[]
    ) => ring.draw(pass, ...rest),
  }),
);

installAppSelectionKinds();

// ── fixtures ──────────────────────────────────────────────────────

/**
 * `slabViewOf(ctx, COSMO)` indexes `ctx.slabs[COSMO]` directly (see
 * `slabs.ts`), so every fixture needs a real cosmological row there —
 * mirroring the pattern `passes.test.ts` uses for the HDR layers.
 */
function makeCtx(): FrameView {
  const vp = new Float32Array(16) as unknown as Mat4;
  const cosmoSlab: Slab = makeCosmoSlab({ vp: Float64Array.from(vp) });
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
      renderTargets: {} as never,
      renderedTargets: new Set<string>(),
    },
    viewSlot: 0,
    viewKind: 'frame',
    // Nothing in this file reads bodyPose.
    bodyPose: () => null,
    cam: {} as never,
    vp,
    slabs: [cosmoSlab, cosmoSlab],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, 0] as Readonly<[number, number, number]>,
    drawPxPerRad: 720,
  });
}

function makeStateWithSizePx(row: SelectionRowBase | null, sizePx: number): EngineState {
  return fake<EngineState>({
    gpu: { selectionRingRenderer: makeRendererSpy() },
    selectionRows: { select: row, focus: null, hover: null },
    settings: { galaxyCatalogs: { sizePx } },
  });
}

const PASS_STUB = {
  setPipeline: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

// A minimal stand-in for the renderer's stateless `draw`.
function makeRendererSpy() {
  return {
    label: 'selectionRingRenderer',
    draw: vi.fn(),
    destroy: vi.fn(),
  };
}

// A minimal placed GalaxyRow at a known world position + diameter: the halo reads the
// `positionMpc` and `radiusMpc` that placement derives from x/y/z and diameterKpc.
function galaxyRow(overrides: Partial<GalaxyRow> = {}) {
  return makeGalaxyRow({
    source: 'glade',
    z: 100, // 100 Mpc away on +z
    diameterKpc: 60, // 60 kpc galaxy
    axisRatio: 1,
    ...overrides,
  });
}

// A structure row — drives the marker pass, never this halo.
function structureRow(): StructureInfo {
  return {
    type: 'structure',
    id: 'virgo',
    name: 'Virgo Cluster',
    category: 'galaxy-cluster',
    worldPos: [10, 0, 0],
    featured: true,
    physicalRadiusMpc: 2,
  };
}

// A scene-body row (planet / famous star / Earth). Like a survey star its halo
// is NEAR0-tagged (radiusMpc 0, floored to a pixel ring), so the COSMO layer
// must ignore it and the NEAR0 sibling must own it.
const BODY_ROW: SelectionRowBase = bodyRowAt('jupiter', [1e-9, 2e-9, -3e-9]);

// A survey-star row — its halo is NEAR0-tagged, so the COSMO layer must ignore
// it and the NEAR0 sibling must own it.
const STAR_ROW: StarCatalogSelectionRow = {
  type: 'starCatalog',
  source: 'gaiaStars',
  index: 7,
  id: null,
  label: 'Field star',
  positionMpc: [0.001, -0.002, 0.0005],
  radiusM: 696340000,
  radiusMpc: 696340000 * SCALE_UNITS.M_TO_MPC,
  driver: starRowDriver(null, 696340000),
};

function makeStateWithSelection(row: SelectionRowBase | null): EngineState {
  return fake<EngineState>({
    gpu: { selectionRingRenderer: makeRendererSpy() },
    selectionRows: { select: row, focus: null, hover: null },
  });
}

// ── enabled() ─────────────────────────────────────────────────────

describe('selectionRingPass.enabled', () => {
  it('returns false when nothing is selected', () => {
    const state = makeStateWithSelection(null);
    const ctx = makeCtx();
    expect(
      selectionRingPass.enabled({ state, ctx, view: slabViewOf(ctx, COSMO), sampledDepth: null }),
    ).toBe(false);
  });

  it('returns true when renderer is non-null and a galaxy row is selected', () => {
    const state = makeStateWithSelection(galaxyRow());
    const ctx = makeCtx();
    expect(
      selectionRingPass.enabled({ state, ctx, view: slabViewOf(ctx, COSMO), sampledDepth: null }),
    ).toBe(true);
  });

  it('is true when the Milky Way row is selected', () => {
    const state = makeStateWithSelection(MILKY_WAY_ROW);
    const ctx = makeCtx();
    expect(
      selectionRingPass.enabled({ state, ctx, view: slabViewOf(ctx, COSMO), sampledDepth: null }),
    ).toBe(true);
  });

  it('stays false for a structure row (marker pass owns that halo)', () => {
    const state = makeStateWithSelection(structureRow() as SelectionRowBase);
    const ctx = makeCtx();
    expect(
      selectionRingPass.enabled({ state, ctx, view: slabViewOf(ctx, COSMO), sampledDepth: null }),
    ).toBe(false);
  });

  it('stays false for a star row (its NEAR0 halo belongs to the sibling layer)', () => {
    const state = makeStateWithSelection(STAR_ROW);
    const ctx = makeCtx();
    expect(
      selectionRingPass.enabled({ state, ctx, view: slabViewOf(ctx, COSMO), sampledDepth: null }),
    ).toBe(false);
  });
});

// ── slab-exclusivity invariant ────────────────────────────────────
//
// The two ring layers share one `selectionRingRenderer`; a frame records both
// into one encoder with one submit, so if both were ever `enabled()`-true in a
// frame both draws would read the last-written uniforms (the writeBuffer/submit
// race). This guards the real bug directly: for EVERY selection kind at most one
// layer is enabled, and the halo-bearing kinds route to the expected slab's
// layer.
describe('selection-ring slab exclusivity (COSMO vs NEAR0)', () => {
  const ctx = makeCtx();
  const cases: ReadonlyArray<{
    name: string;
    row: SelectionRowBase | null;
    cosmo: boolean;
    near0: boolean;
  }> = [
    { name: 'nothing selected', row: null, cosmo: false, near0: false },
    { name: 'galaxy', row: galaxyRow(), cosmo: true, near0: false },
    { name: 'milkyWay', row: MILKY_WAY_ROW, cosmo: true, near0: false },
    { name: 'star', row: STAR_ROW, cosmo: false, near0: true },
    { name: 'body', row: BODY_ROW, cosmo: false, near0: true },
    { name: 'structure', row: structureRow() as SelectionRowBase, cosmo: false, near0: false },
  ];

  for (const { name, row, cosmo, near0 } of cases) {
    it(`${name}: never both layers, routes to the right slab`, () => {
      const state = makeStateWithSelection(row);
      const view = slabViewOf(ctx, COSMO);
      const cosmoEnabled = selectionRingPass.enabled({ state, ctx, view, sampledDepth: null });
      const near0Enabled = near0SelectionRingPass.enabled({ state, ctx, view, sampledDepth: null });
      expect(cosmoEnabled && near0Enabled).toBe(false);
      expect(cosmoEnabled).toBe(cosmo);
      expect(near0Enabled).toBe(near0);
    });
  }
});

// ── draw() ────────────────────────────────────────────────────────

describe('selectionRingPass.draw', () => {
  it('computes ringRadiusPx from the row and forwards to renderer', () => {
    const state = makeStateWithSizePx(galaxyRow(), 4);
    const ctx = makeCtx();
    selectionRingPass.draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });

    const rendererSpy = state.gpu.selectionRingRenderer as unknown as ReturnType<
      typeof makeRendererSpy
    >;
    expect(rendererSpy.draw).toHaveBeenCalledOnce();
    // The selection is `draw`'s 4th argument.
    const arg = rendererSpy.draw.mock.calls[0]![4]!;
    // worldPos copied straight from the row's x/y/z
    expect(arg.worldPos[0]).toBeCloseTo(0);
    expect(arg.worldPos[1]).toBeCloseTo(0);
    expect(arg.worldPos[2]).toBeCloseTo(100);
    // Drawn radius 0.12 Mpc (60 kpc, padded 4x) at 100 Mpc is under a pixel: the floor
    // pointSizePx (4) * 6 = 24 wins.
    expect(arg.ringRadiusPx).toBeCloseTo(24, 5);
  });

  it('hugs a resolved galaxy at 1.5× its apparent drawn radius', () => {
    const state = makeStateWithSizePx(galaxyRow({ z: 1 }), 4);
    const ctx = makeCtx();

    selectionRingPass.draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });
    const rendererSpy = state.gpu.selectionRingRenderer as unknown as ReturnType<
      typeof makeRendererSpy
    >;
    const arg = rendererSpy.draw.mock.calls[0]![4]!;
    // (0.12 / 1) * 720 = 86.4 px apparent radius; * 1.5 = 129.6.
    expect(arg.ringRadiusPx).toBeCloseTo(129.6, 4);
    expect(arg.alpha).toBe(1);
  });

  it('draws nothing once the galaxy outgrows the screen', () => {
    // 864 px across on a 720 px short side.
    const state = makeStateWithSizePx(galaxyRow({ z: 0.2 }), 4);
    const ctx = makeCtx();

    selectionRingPass.draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });
    const rendererSpy = state.gpu.selectionRingRenderer as unknown as ReturnType<
      typeof makeRendererSpy
    >;
    expect(rendererSpy.draw).not.toHaveBeenCalled();
  });

  it('draws the ring at MILKY_WAY_CENTER_WORLD for a milkyWay row', () => {
    const state = makeStateWithSizePx(MILKY_WAY_ROW, 4);
    // From the Sun the disc outgrows the view and no ring is drawn, so stand 1 Mpc off.
    const ctx = { ...makeCtx(), drawCamPos: [1, 0, 0] as const };
    selectionRingPass.draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });

    const rendererSpy = state.gpu.selectionRingRenderer as unknown as ReturnType<
      typeof makeRendererSpy
    >;
    expect(rendererSpy.draw).toHaveBeenCalledOnce();
    const arg = rendererSpy.draw.mock.calls[0]![4]!;
    expect(arg.worldPos[0]).toBeCloseTo(MILKY_WAY_CENTER_WORLD[0]);
    expect(arg.worldPos[1]).toBeCloseTo(MILKY_WAY_CENTER_WORLD[1]);
    expect(arg.worldPos[2]).toBeCloseTo(MILKY_WAY_CENTER_WORLD[2]);
    expect(Number.isFinite(arg.ringRadiusPx)).toBe(true);
    expect(arg.ringRadiusPx).toBeGreaterThan(0);
  });

  it('calls renderer.draw() exactly once with viewProj + viewport', () => {
    const state = makeStateWithSizePx(galaxyRow(), 4);
    const ctx = makeCtx();
    selectionRingPass.draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });
    const rendererSpy = state.gpu.selectionRingRenderer as unknown as ReturnType<
      typeof makeRendererSpy
    >;
    expect(rendererSpy.draw).toHaveBeenCalledOnce();
    // The viewport is `draw`'s 3rd argument.
    expect(rendererSpy.draw.mock.calls[0]![2]).toEqual([1280, 720]);
  });

  // Cross-file contract (Task 12): the occlusion joint's COVERAGE half reads
  // 'foreground:0's colour view (its alpha, via lib/sceneDepth.wesl), not its
  // depth view — each painter-chain row clears its own depth (spec §7.3), so
  // the depth buffer can no longer back a coverage test. Its depth half comes
  // from the step's own `sampledDepth`, so this still fails if the layer
  // is ever pointed back at `depthViewOf`.
  it('passes the foreground colour view (not a depthViewOf lookup) in the joint', () => {
    const state = makeStateWithSizePx(galaxyRow(), 4);
    const sentinelColorView = {} as GPUTextureView;
    const farDepthView = {} as GPUTextureView;
    const viewOf = vi.fn<(id: string) => GPUTextureView>(() => sentinelColorView);
    const depthViewOf = vi.fn<(id: string) => GPUTextureView>(() => ({}) as GPUTextureView);
    const ctx = {
      ...makeCtx(),
      snapshot: {
        ...makeCtx().snapshot,
        renderTargets: {
          viewOf,
          depthViewOf,
          farDepthView: () => farDepthView,
        } as unknown as FrameView['snapshot']['renderTargets'],
        renderedTargets: new Set(['foreground:0']),
      },
    };

    selectionRingPass.draw({
      pass: PASS_STUB,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });

    expect(viewOf).toHaveBeenCalledWith('foreground:0');
    expect(depthViewOf).not.toHaveBeenCalled();
    const rendererSpy = state.gpu.selectionRingRenderer as unknown as ReturnType<
      typeof makeRendererSpy
    >;
    expect(rendererSpy.draw.mock.calls[0]![5]).toEqual({
      kind: 'sampled-depth',
      colorView: sentinelColorView,
      depthView: farDepthView,
      frame: null,
    });
  });
});
