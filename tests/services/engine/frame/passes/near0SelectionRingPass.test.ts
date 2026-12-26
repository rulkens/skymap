import { fake } from '../../../../helpers/fake';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { near0SelectionRingPass } from '../../../../../src/services/engine/frame/passes/near0SelectionRingPass';
import { drawSelectionRing } from '../../../../../src/services/gpu/renderers/selectionRing/render/draw/drawSelectionRing';
import type { SelectionRingRenderer } from '../../../../../src/services/gpu/renderers/selectionRing/@types/SelectionRingRenderer';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { StructureInfo } from '../../../../../src/@types/data/structure/StructureInfo';
import { selectionRingRadiusPx } from '../../../../../src/services/engine/helpers/selectionRingRadiusPx';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { deriveBodyStates } from '../../../../../src/services/engine/frame/deriveBodyStates';
import { CONST_J2000 } from '../../../../../src/data/time/constJ2000';
import { makeGalaxyRow } from '../../../../fixtures/makeGalaxyRow';
import { starRowDriver } from '../../../../fixtures/starRowDriver';
import { bodyDriverGeometry } from '../../../../../src/utils/scene/bodyDriverGeometry';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { bodyRowAt } from '../../../../../src/utils/scene/bodyRowAt';
import { installAppSelectionKinds } from '../../../../support/installAppSelectionKinds';
import type { SelectionRowBase } from '../../../../../src/@types/engine/selection/SelectionRowBase';
import type { StarCatalogSelectionRow } from '../../../../../src/layers/starCatalog/selection/@types/StarCatalogSelectionRow';

vi.mock(
  '../../../../../src/services/gpu/renderers/selectionRing/render/draw/drawSelectionRing',
  () => ({ drawSelectionRing: vi.fn() }),
);

beforeEach(() => {
  vi.mocked(drawSelectionRing).mockClear();
});

installAppSelectionKinds();

// The enable gate never touches ctx or view — bare casts stand in for both.
const CTX = fake<FrameView>({ snapshot: { renderedTargets: new Set<string>() } });
const VIEW_STUB = {} as unknown as SlabView;

// A stand-in for the shared selection-ring renderer handle; the draw call is the mocked free function.
function makeRenderer() {
  return fake<SelectionRingRenderer>({ label: 'selectionRingRenderer' });
}

// The halo (6th argument) the pass last handed `drawSelectionRing`.
function lastHalo() {
  return vi.mocked(drawSelectionRing).mock.calls[0]![5];
}

// The star arm — a self-contained display projection of a picked survey star.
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

// A galaxy row — yields a NON-null halo, but tagged COSMO. It exercises the
// distinction between "no halo" and "halo for the other slab".
const GALAXY_ROW: SelectionRowBase = makeGalaxyRow({
  source: 'glade',
  z: 100,
  diameterKpc: 60,
  axisRatio: 1,
});

// A structure row — drives the cluster marker pass, never this halo.
const STRUCTURE_ROW: StructureInfo = {
  type: 'structure',
  id: 'virgo',
  name: 'Virgo Cluster',
  category: 'galaxy-cluster',
  worldPos: [10, 0, 0],
  featured: true,
  physicalRadiusMpc: 2,
};

function stateWith(
  row: SelectionRowBase | null,
  renderer: SelectionRingRenderer | null = makeRenderer(),
): EngineState {
  return fake<EngineState>({
    gpu: { selectionRingRenderer: renderer },
    selectionRows: { select: row, focus: null, hover: null },
    settings: { galaxyCatalogs: { sizePx: 2 } },
  });
}

describe('near0SelectionRingPass.enabled', () => {
  it('is true when a star row is selected and the renderer is present', () => {
    expect(
      near0SelectionRingPass.enabled({
        state: stateWith(STAR_ROW),
        ctx: CTX,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(true);
  });

  it('is false when nothing is selected', () => {
    expect(
      near0SelectionRingPass.enabled({
        state: stateWith(null),
        ctx: CTX,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('is false for a structure row (the marker pass owns that halo)', () => {
    expect(
      near0SelectionRingPass.enabled({
        state: stateWith(STRUCTURE_ROW as SelectionRowBase),
        ctx: CTX,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  // The race guard: a galaxy yields a NON-null halo, but tagged COSMO. If this
  // layer gated on halo-presence alone it would enable here, and both ring
  // layers would write the shared renderer in one frame. Gating on the slab
  // keeps it disabled so only the COSMO sibling draws.
  it('is false for a galaxy row (COSMO-tagged halo present, but not this slab)', () => {
    expect(
      near0SelectionRingPass.enabled({
        state: stateWith(GALAXY_ROW),
        ctx: CTX,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

// A NEAR0 star anchor whose camera-relative distance sits well OUTSIDE the
// adaptive far plane — the exact condition that produced the reported bug:
// with the camera orbiting something much nearer, `slab.far`
// (foregroundFrustum's `orbit × 100`) drops below the pinned star's anchor
// distance, and the un-clamped ring quad frustum-clips away while the star
// sprite (which clamps clip-z) survives.
const FAR_STAR_ROW: StarCatalogSelectionRow = {
  type: 'starCatalog',
  source: 'gaiaStars',
  index: 3,
  id: null,
  label: 'Field star',
  positionMpc: [3e-5, 4e-5, 0], // camera at origin ⇒ camDist 5e-5 Mpc
  radiusM: 696340000,
  radiusMpc: 696340000 * SCALE_UNITS.M_TO_MPC,
  driver: starRowDriver(null, 696340000),
};

// A SlabView with `slab.far` BELOW the star's camDist. camPos at the origin
// so the camera-relative centre equals worldPos. `vp`/`camPos`/`viewportPx` are
// the shape the renderer spy reads without interpreting.
function farClippingView(farMpc: number): SlabView {
  return fake<SlabView>({
    slab: {
      index: 0,
      near: 1e-10,
      far: farMpc,
      vp: new Float64Array(16),
      frame: { kind: 'world-mpc', originRelative: true },
      precision: 'f64',
      reversedZ: false,
    },
    vp: new Float32Array(16),
    camPos: [0, 0, 0],
    viewportPx: [1920, 1080],
    window: { originPx: [0, 0], sizePx: [1920, 1080] },
  });
}

describe('near0SelectionRingPass.draw — far-plane clamp regression', () => {
  it('pulls the ring centre inside the far plane while sizing from the TRUE distance', () => {
    const renderer = makeRenderer();
    const state = stateWith(FAR_STAR_ROW, renderer);

    const trueCamDist = Math.hypot(3e-5, 4e-5, 0); // 5e-5 Mpc
    const farMpc = 1e-6; // far below the anchor distance ⇒ would clip un-clamped
    const view = farClippingView(farMpc);
    const ctx = fake<FrameView>({
      snapshot: { bodyStates: deriveBodyStates(0), simDays: 0, renderedTargets: new Set<string>() },
      drawPxPerRad: 1000,
    });

    const pass = {} as unknown as GPURenderPassEncoder;
    near0SelectionRingPass.draw({
      pass,
      view,
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });

    expect(drawSelectionRing).toHaveBeenCalledTimes(1);
    const opts = lastHalo();
    const handed = opts.worldPos as [number, number, number];
    const handedLen = Math.hypot(handed[0], handed[1], handed[2]);

    // Clamped inside the far plane so the quad is no longer frustum-clipped.
    expect(handedLen).toBeLessThanOrEqual(farMpc);
    // Direction preserved — still collinear with the un-clamped anchor.
    expect(handed[0] / handed[1]).toBeCloseTo(3e-5 / 4e-5, 12);

    // Ring size still reflects the TRUE camera distance, not the clamped length:
    // the 1.5×-apparent sizing must stay physical.
    const expectedPx = selectionRingRadiusPx(
      696340 * SCALE_UNITS.KM_TO_MPC,
      trueCamDist,
      1000,
      state.settings.galaxyCatalogs.sizePx,
      // A solid body's ring stands off its silhouette.
      1.5,
    ).ringRadiusPx;
    expect(opts.ringRadiusPx).toBeCloseTo(expectedPx, 12);
  });
});

describe('near0SelectionRingPass.draw — live body position', () => {
  // A body's SelectionRowBase snapshots its position at pick time, but the sim clock
  // keeps orbiting it. The ring must centre on the LIVE position this frame, not
  // the stale snapshot. This fails against the old code, which centred on
  // `halo.worldPos` (= the stale `row.positionMpc`).
  it('centres on the live snapshot position, not the stale row position', () => {
    // Advance well past epoch so the derived Earth position is clearly not the
    // stale row snapshot — the exact reported bug.
    const simDays = CONST_J2000 + 300;
    const livePos = deriveBodyStates(simDays).get(asSceneBodyId('earth'))!.positionMpc;

    // A deliberately-wrong snapshot: a magnitude/direction the live Earth never
    // has (Earth's heliocentric offset is ~1 AU ≈ 5e-12 Mpc). Both stay well
    // inside the far plane below, so neither is length-clamped.
    const staleRow: SelectionRowBase = bodyRowAt('earth', [1e-6, 0, 0]);

    const renderer = makeRenderer();
    const state = stateWith(staleRow, renderer);
    const view = farClippingView(1); // farMpc 1 Mpc ⇒ no clamp at this scale
    const ctx = fake<FrameView>({
      snapshot: {
        bodyStates: deriveBodyStates(simDays),
        simDays,
        renderedTargets: new Set<string>(),
      },
      drawPxPerRad: 1000,
    });

    near0SelectionRingPass.draw({
      pass: {} as unknown as GPURenderPassEncoder,
      view,
      ctx,
      state,
      renderers: {
        selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
      },
      sampled: {},
      sampledDepth: null,
    });

    const handed = lastHalo().worldPos as [number, number, number];

    // camPos is the origin, so the handed camera-relative centre equals the live
    // world position — and is NOT the stale [1e-6, 0, 0] snapshot.
    expect(handed[0]).toBeCloseTo(livePos[0], 15);
    expect(handed[1]).toBeCloseTo(livePos[1], 15);
    expect(handed[2]).toBeCloseTo(livePos[2], 15);
    expect(Math.hypot(handed[0], handed[1], handed[2])).not.toBeCloseTo(1e-6, 9);
  });
});

describe('near0SelectionRingPass.draw — overflow fade', () => {
  // Earth at the opening pose is 0.41 of the short side: its lifted name is already off screen.
  it('draws no ring once the caption has left the screen', () => {
    const bodyStates = deriveBodyStates(0);
    const [x, y, z] = bodyStates.get(asSceneBodyId('earth'))!.positionMpc;
    const row = bodyRowAt('earth', [x, y, z]);
    const drawAtShortSideFraction = (fraction: number) => {
      const renderer = makeRenderer();
      const state = stateWith(row, renderer);
      const camDist = (2 * row.radiusMpc * 1000) / (fraction * 1080);
      near0SelectionRingPass.draw({
        pass: {} as unknown as GPURenderPassEncoder,
        view: { ...farClippingView(1), camPos: [x - camDist, y, z] },
        ctx: fake<FrameView>({
          snapshot: { bodyStates, simDays: 0, renderedTargets: new Set<string>() },
          drawPxPerRad: 1000,
        }),
        state,
        renderers: { selectionRingRenderer: renderer as never },
        sampled: {},
        sampledDepth: null,
      });
      return vi.mocked(drawSelectionRing).mock.calls.length;
    };

    expect(drawAtShortSideFraction(0.2)).toBe(1);
    vi.mocked(drawSelectionRing).mockClear();
    expect(drawAtShortSideFraction(0.41)).toBe(0);
  });
});
