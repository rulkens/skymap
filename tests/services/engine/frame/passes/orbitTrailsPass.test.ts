/**
 * orbitTrailsPass — the conic orbit-trails content row.
 *
 * Load-bearing: (1) the f64 seam, every conic's Ginv composes from `view.slab.vp`, NOT the
 * f32-narrowed `view.vp` (identity-pinned via a mocked `composeOrbitConic`); (2) ONE
 * `renderer.draw` paints every VISIBLE conic at as one row of the renderer's columns, with sub-cull orbits dropped from the batch.
 *
 * Plus the handle gates: `enabled` is renderer presence AND the foreground distance gate AND the
 * per-REGION sub-pixel bound, and `draw` no-ops on a null handle. The roster is
 * `state.orbitTrailGroups`.
 */

import { SEEDED_STAR_CATALOGS } from '../../../../../src/layers/starCatalog/seededStars/data/seededStarCatalogs';
import { positionedBodiesOf } from '../../../../helpers/frame/positionedBodiesOf';
import { describe, it, expect, vi } from 'vitest';
import { mat4d } from 'wgpu-matrix';

import { createOrbitTrailRenderer } from '../../../../../src/services/gpu/renderers/bodies/render/orbitTrailRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { orbitTrailsPass } from '../../../../../src/services/engine/frame/passes/orbitTrailsPass';
import { gateTrailGroup } from '../../../../../src/services/engine/layer/gateTrailGroup';
import { APP_VISIBILITY_REGISTRY } from '../../../../../src/compositions/appVisibility';
import { FOREGROUND_MAX_DISTANCE_MPC } from '../../../../../src/data/rendering/foregroundMaxDistance';
import { RENDER_ORIGIN_MPC } from '../../../../../src/data/renderOrigin';
import { makeSlab } from '../../../../fixtures/makeSlab';
import { CONST_J2000 } from '../../../../../src/data/time/constJ2000';
import { ORBITAL_ELEMENTS } from '../../../../../src/data/bodies/orbitalElements';
import { BODY_TRAIL_ELEMENTS } from '../../../../../src/layers/body/orbitTrails/data/bodyTrailElements';
import { deriveBodyStates } from '../../../../../src/services/engine/frame/deriveBodyStates';
import { eccentricAnomalyFromMean } from '../../../../../src/utils/orbit/eccentricAnomalyFromMean';
import { propagateElements } from '../../../../../src/utils/orbit/propagateElements';
import { keplerianEllipse } from '../../../../../src/utils/orbit/keplerianEllipse';
import { keplerianPositionMpc } from '../../../../../src/utils/orbit/keplerianPositionMpc';
import type { SampledDepth } from '../../../../../src/@types/engine/frame/SampledDepth';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { OrbitalElements } from '../../../../../src/@types/scene/OrbitalElements';
import type { OrbitTrailDrawArgs } from '../../../../../src/services/gpu/renderers/bodies/@types/OrbitTrailDrawArgs';
import { composeBodySlabMvp } from '../../../../../src/utils/camera/bodyCompose/composeBodySlabMvp';
import { narrowMat4 } from '../../../../../src/utils/math/narrowMat4';
import { SCENE_PLANETS } from '../../../../../src/data/bodies/scenePlanets';
import { SCENE_SUN } from '../../../../../src/layers/starCatalog/bodies/sceneSun';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { findByIdOrThrow } from '../../../../../src/utils/object/findByIdOrThrow';
import { innerBoundRadiusM } from '../../../../../src/utils/occlusion/innerBoundRadiusM';

// Mock composeOrbitConic to assert which vp it consumed by identity and write each conic's
// row with recognisable sentinels (Ginv zero; clip basis (Cc, Ac, Bc); arc). Distinct values pin
// the packing offsets.
type ComposeWrites = {
  ginv0: Float32Array;
  ginv1: Float32Array;
  ginv2: Float32Array;
  cc: Float32Array;
  ac: Float32Array;
  bc: Float32Array;
  arc: Float32Array;
};
const writeSentinels = vi.hoisted(
  () =>
    (arc: readonly [number, number]) =>
    (...args: unknown[]): void => {
      const out = args[6] as ComposeWrites;
      const row = args[7] as number;
      const at = row * 4;
      out.cc.set([301, 302, 303, 0], at);
      out.ac.set([401, 402, 403, 0], at);
      out.bc.set([501, 502, 503, 0], at);
      out.arc.set(arc, row * 2);
    },
);
vi.mock('../../../../../src/utils/camera/bodyCompose/composeOrbitConic', () => ({
  composeOrbitConic: vi.fn(writeSentinels([601, 602])),
}));
import { composeOrbitConic } from '../../../../../src/utils/camera/bodyCompose/composeOrbitConic';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';

// Lets one test hand the pass a snapshot that differs from raw Kepler; unset, the
// real map passes through untouched.
const snapshotOverride = vi.hoisted(() => ({ states: undefined as unknown }));
vi.mock('../../../../../src/services/engine/frame/sceneBodyStates', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../../../src/services/engine/frame/sceneBodyStates')
    >();
  return {
    sceneBodyStates: ((...args: Parameters<typeof actual.sceneBodyStates>) =>
      (snapshotOverride.states as ReturnType<typeof actual.sceneBodyStates> | undefined) ??
      actual.sceneBodyStates(...args)) as typeof actual.sceneBodyStates,
  };
});

const composeMock = composeOrbitConic as unknown as ReturnType<typeof vi.fn>;

// The J2000 oracle, hand-derived with its own helpers (`keplerianEllipse`; the snapshot body less
// its raw Kepler offset for the trail's focus) so expected values never come from the layer.
function conicAtJ2000(el: OrbitalElements) {
  const { centerOffsetMpc, semiMajorMpc, semiMinorMpc } = keplerianEllipse(el);
  const bodyMpc = deriveBodyStates(CONST_J2000).get(el.id)!.positionMpc;
  const keplerMpc = keplerianPositionMpc(el);
  return {
    centerMpc: [0, 1, 2].map(
      (i) => bodyMpc[i]! - keplerMpc[i]! + centerOffsetMpc[i]!,
    ) as unknown as Vec3,
    semiMajorMpc,
    semiMinorMpc,
    eccentricity: el.eccentricity,
    meanAnomalyRad: el.meanAnomalyRad,
    color: el.color,
  };
}

// Mercury leads the pass's rows so the staging-layout asserts below address instance 0 by
// construction, not by the body Layer's roster order (Earth leads that one).
const TRAIL_ROWS = [
  BODY_TRAIL_ELEMENTS.find((e) => e.id === 'mercury')!,
  ...BODY_TRAIL_ELEMENTS.filter((e) => e.id !== 'mercury'),
];
const MERCURY_CONIC = conicAtJ2000(BODY_TRAIL_ELEMENTS.find((e) => e.id === 'mercury')!);
const MOON_CONIC = conicAtJ2000(BODY_TRAIL_ELEMENTS.find((e) => e.id === 'moon')!);

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

// Bare ctx for the null-handle and draw cases: draw never reads ctx, and
// enabled's handle check must short-circuit BEFORE the ctx.cam read
// (renderFrame fixtures carry null handles and a bare ctx).
const CTX_STUB = {} as FrameView;

const sceneBodiesAt = (simDays: number) =>
  positionedBodiesOf(
    [...SCENE_PLANETS, ...Object.values(SEEDED_STAR_CATALOGS).flat()],
    deriveBodyStates(simDays),
  );

// 720-px viewport, 45° fovY, tangent-exact — every ctx fixture below reads
// this instead of restating (canvasSize, fovYRad).
const FIXTURE_PX_PER_RAD = 720 / (2 * Math.tan(Math.PI / 4 / 2));

// enabled also reads ctx.cam.distance (foreground gate) and the camera position + projection
// knobs (sub-pixel cull). The camera sits AT the origin, inside the system's reach, so the
// cull stays enabled and `distance` alone drives the gate assertions.
function makeCtx(distance: number): FrameView {
  return {
    snapshot: {
      nowMs: 0,
      meshBodies: [],
      sceneBodies: sceneBodiesAt(CONST_J2000),
      bodyStates: deriveBodyStates(CONST_J2000),
    },
    cam: { distance },
    drawCamPos: [0, 0, 0],
    drawPxPerRad: FIXTURE_PX_PER_RAD,
  } as unknown as FrameView;
}

// draw reads ctx.drawCamPos, ctx.drawPxPerRad (per-orbit cull/fade) and ctx.simDays (re-derives
// each conic); evaluated at CONST_J2000 so conics reproduce the J2000 oracle. The camera sits a
// hair off the Sun: heliocentric planet orbits project large, tiny geocentric moon orbits stay
// sub-pixel and cull. No single pose shows every orbit, so the seam is asserted for ALL composed
// conics and the layout for the first (Mercury, MERCURY_CONIC, always visible).
function makeDrawCtx(): FrameView {
  return {
    snapshot: {
      bodyStates: deriveBodyStates(CONST_J2000),
      meshBodies: [],
      sceneBodies: sceneBodiesAt(CONST_J2000),
      simDays: CONST_J2000,
      focusBlend: 0,
      nowMs: 0,
      // Distinct from the sampled depth view so a null-frame draw's depthView is
      // pinned to THIS, never the sampled row's texture.
      renderTargets: { farDepthView: () => FAR_DEPTH_VIEW_STUB },
    },
    // The sampled depth row's body: only Earth resolves, so a layer reading the
    // wrong row's body id gets a null pose and no depth frame.
    bodyPose: (bodyId: string) =>
      bodyId === 'earth'
        ? { eyeRelBodyM: DEPTH_ROW_EYE_M, basisM: [1, 0, 0, 0, 1, 0, 0, 0, 1] }
        : null,
    drawCamPos: [1e-13, 0, 0],
    // Matches makeNear0View's viewportPx: the occluder binder reads the canvas
    // (like its sibling body binders) while the per-orbit cull reads the view.
    drawPxPerRad: FIXTURE_PX_PER_RAD,
    cam: { distance: 1e-13 },
  } as unknown as FrameView;
}

// The eye in Earth's fixed frame for the sampled depth row below — metres, and
// asymmetric so a dropped or swapped axis in the km conversion shows up.
const DEPTH_ROW_EYE_M: Vec3 = [6.6e6, -1.2e6, 3.4e5];

const DEPTH_VIEW_STUB = {} as GPUTextureView;

// `ctx.renderTargets.farDepthView()`'s stand-in — what a null depth frame
// must arrive bound to, never `DEPTH_VIEW_STUB`.
const FAR_DEPTH_VIEW_STUB = {} as GPUTextureView;

/**
 * The `body-m` row that last cleared `foreground:0`'s depth. Its f64 vp is
 * INVERTIBLE (makeSlab's default ramp is singular) — the layer inverts it.
 */
function makeDepthRow(): Slab {
  return makeSlab({
    vp: Float64Array.from([2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 5, 6, 7, 1]),
    frame: { kind: 'body-m', hostId: asSceneBodyId('earth') },
  });
}

/**
 * A SlabView whose f64 `slab.vp` and f32 `vp` are deliberately DIFFERENT
 * arrays, so a first-arg identity check unambiguously reveals which one the
 * layer fed to composeOrbitConic. `makeDepth`'s row carries a THIRD vp for the
 * same reason: the depth frame must ride the sampled row, not this view.
 */
function makeDepth(row: Slab | null = makeDepthRow()): SampledDepth {
  return { view: DEPTH_VIEW_STUB, row };
}

function makeNear0View(): SlabView {
  const f64Vp = Float64Array.from({ length: 16 }, (_, i) => i + 0.5);
  const f32Vp = new Float32Array(16);
  const slab: Slab = makeSlab({ vp: f64Vp });
  return {
    slab,
    vp: f32Vp,
    camPos: [0, 0, 5],
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

function makeEyeCtx(simDays: number, eye: Vec3): FrameView {
  return {
    snapshot: {
      bodyStates: deriveBodyStates(simDays),
      meshBodies: [],
      sceneBodies: sceneBodiesAt(simDays),
      simDays,
      focusBlend: 0,
      nowMs: 0,
      renderTargets: { farDepthView: () => FAR_DEPTH_VIEW_STUB },
    },
    bodyPose: () => null,
    drawCamPos: eye,
    drawPxPerRad: FIXTURE_PX_PER_RAD,
    cam: { distance: 1e-13 },
  } as unknown as FrameView;
}

function makeRendererSpy() {
  const device = fakeGpuDevice();
  return {
    draw: vi.fn<(pass: GPURenderPassEncoder, args: OrbitTrailDrawArgs) => void>(),
    device,
    resources: createOrbitTrailRenderer(device, 'rgba16float').resources,
  };
}

// The 46-float record of each row, the columns laid end to end in `OrbitInstance` order: the
// asserts below address floats by that position (colour 12..15, phase 16..19, occluder basis 34..45).
const RECORD_FLOATS = 46;
function recordsOf({ columns, count }: OrbitTrailDrawArgs): Float32Array {
  const out = new Float32Array(count * RECORD_FLOATS);
  const order = [
    ['ginv0', 4],
    ['ginv1', 4],
    ['ginv2', 4],
    ['params', 4],
    ['phase', 4],
    ['cc', 4],
    ['ac', 4],
    ['bc', 4],
    ['arc', 2],
    ['occCentre', 4],
    ['occMajor', 4],
    ['occMinor', 4],
  ] as const;
  for (let row = 0; row < count; row++) {
    let at = row * RECORD_FLOATS;
    for (const [name, lanes] of order) {
      out.set(columns[name].subarray(row * lanes, row * lanes + lanes), at);
      at += lanes;
    }
  }
  return out;
}

// The default roster is core's group at fade 1; `groups` swaps in groups with their own fades,
// `impostorOn` drives the debug overlay, `selection` the selected/focused refs.
function makeState(
  orbitTrailRenderer: unknown,
  opts: {
    impostorOn?: boolean;
    groups?: EngineState['orbitTrailGroups'];
    selection?: Partial<EngineState['selection']>;
  } = {},
): EngineState {
  return {
    gpu: { orbitTrailRenderer },
    selection: { select: null, focus: null, ...opts.selection },
    settings: {
      debug: {
        overlays: { 'orbit-trail-impostor': opts.impostorOn ?? false },
      },
    },
    orbitTrailGroups: opts.groups ?? [{ show: 'orbitTrails', rows: TRAIL_ROWS, fade: () => 1 }],
  } as unknown as EngineState;
}

// The pass hands its record to drawOrbitTrails; forward to the spy so the packed args stay observable.
vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawOrbitTrails', () => ({
  drawOrbitTrails: (pass: unknown, r: { draw(p: unknown, a: unknown): void }, args: unknown) =>
    r.draw(pass, args),
}));

describe('orbitTrailsPass.enabled', () => {
  it("stays on while any group's fade is above 0, and is off when all are 0", () => {
    const group = (fade: number) => ({
      show: 'orbitTrails' as const,
      rows: TRAIL_ROWS,
      fade: () => fade,
    });
    const near = makeCtx(FOREGROUND_MAX_DISTANCE_MPC / 2);
    const view = makeNear0View();
    const enabledWith = (...fades: number[]) =>
      orbitTrailsPass.enabled({
        state: makeState(makeRendererSpy(), { groups: fades.map(group) }),
        ctx: near,
        view,
        sampledDepth: null,
      });
    expect(enabledWith(0, 1)).toBe(true);
    expect(enabledWith(0, 0)).toBe(false);
  });

  it('gates on the renderer handle + the foreground band over the boot-composed roster', () => {
    const view = makeNear0View();
    // Null handle (pre-bootstrap): the handle check short-circuits before any
    // ctx read, so a bare ctx is safe.
    expect(
      orbitTrailsPass.enabled({ state: makeState(null), ctx: CTX_STUB, view, sampledDepth: null }),
    ).toBe(false);
    // The group as core composes it: its value carries the `orbitTrails` entry's
    // `foreground` band, read at the view's eye. Beyond the gate the AU-to-lunar
    // trails are deep sub-pixel: off, so the (hdr, NEAR0) step can be skipped
    // wholesale at galaxy zoom. Gate edge + a decade beyond, both derived so a
    // farther seed growing the gate carries.
    const gateState = {
      visibilityEntries: APP_VISIBILITY_REGISTRY,
      subsystems: { fades: { opacityOf: () => 1 }, clipPlayer: { clipOpacityOf: () => 1 } },
    } as unknown as EngineState;
    const groups = [gateTrailGroup({ show: 'orbitTrails', rows: BODY_TRAIL_ELEMENTS }, gateState)];
    const state = makeState(makeRendererSpy(), { groups });
    const atEye = (distance: number): FrameView =>
      ({ ...makeCtx(distance), drawCamPos: [0, 0, distance] }) as unknown as FrameView;
    expect(orbitTrailsPass.enabled({ state, ctx: atEye(1e-10), view, sampledDepth: null })).toBe(
      true,
    );
    expect(
      orbitTrailsPass.enabled({
        state,
        ctx: atEye(FOREGROUND_MAX_DISTANCE_MPC),
        view,
        sampledDepth: null,
      }),
    ).toBe(false);
    expect(
      orbitTrailsPass.enabled({
        state,
        ctx: atEye(FOREGROUND_MAX_DISTANCE_MPC * 10),
        view,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('disables when even the largest orbit is sub-CULL_PX (whole-layer cull)', () => {
    // Camera 1e-6 Mpc from the origin — inside the shared foreground gate,
    // but the whole system's reach (Neptune's orbit, ~1.5e-9 Mpc) subtends
    // only ~2.5 px there, under the 10-px CULL_PX floor. The per-orbit loop
    // would cull every conic, so `enabled` must drop the layer from the
    // pass plan instead of packing zero records.
    const state = makeState(makeRendererSpy());
    const ctx = {
      snapshot: {
        bodyStates: deriveBodyStates(CONST_J2000),
        simDays: CONST_J2000,
        meshBodies: [],
        sceneBodies: sceneBodiesAt(CONST_J2000),
      },
      cam: { distance: 1e-6 },
      drawCamPos: [1e-6, 0, 0],
      drawPxPerRad: FIXTURE_PX_PER_RAD,
    } as unknown as FrameView;
    expect(orbitTrailsPass.enabled({ state, ctx, view: makeNear0View(), sampledDepth: null })).toBe(
      false,
    );
  });

  it('the whole-layer cull still drops solar-system trails at galactic distance', () => {
    // 8.178e-3 Mpc from the Sun — the Galactic Centre's own distance, and the pose
    // a Sgr A* visit parks at. Well inside the shared foreground gate, so only the
    // region cull can drop the layer; the AU-to-lunar trails are ~1e-5 px there.
    const state = makeState(makeRendererSpy());
    const ctx = {
      snapshot: {
        bodyStates: deriveBodyStates(CONST_J2000),
        simDays: CONST_J2000,
        meshBodies: [],
        sceneBodies: sceneBodiesAt(CONST_J2000),
      },
      cam: { distance: 8.178e-3 },
      drawCamPos: [8.178e-3, 0, 0],
      drawPxPerRad: FIXTURE_PX_PER_RAD,
    } as unknown as FrameView;
    expect(ctx.cam.distance).toBeLessThan(FOREGROUND_MAX_DISTANCE_MPC);
    expect(orbitTrailsPass.enabled({ state, ctx, view: makeNear0View(), sampledDepth: null })).toBe(
      false,
    );
  });
});

describe('orbitTrailsPass.draw', () => {
  it('composes each visible conic from view.slab.vp and issues ONE packed draw', () => {
    composeMock.mockClear();
    const renderer = makeRendererSpy();
    const view = makeNear0View();

    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view,
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });

    const n = composeMock.mock.calls.length;
    expect(n).toBeGreaterThan(0);
    for (const call of composeMock.mock.calls) {
      expect(call[0]).toBe(view.slab.vp);
      expect(call[0]).not.toBe(view.vp);
    }
    // Conics compose in table order skipping culled ones, so call 0 is the
    // first conic (Mercury), which is visible from the Sun — check its wiring.
    // The conic vectors are re-derived per frame (fresh arrays), so compare by
    // VALUE; at CONST_J2000 they reproduce the static MERCURY_CONIC oracle.
    // viewportPx and the render origin still pass through by reference.
    const first = MERCURY_CONIC;
    const call0 = composeMock.mock.calls[0]!;
    const center0 = call0[1] as unknown as Vec3;
    const semiMajor0 = call0[2] as unknown as Vec3;
    const semiMinor0 = call0[3] as unknown as Vec3;
    expect(center0[0]).toBeCloseTo(first.centerMpc[0], 20);
    expect(center0[1]).toBeCloseTo(first.centerMpc[1], 20);
    expect(center0[2]).toBeCloseTo(first.centerMpc[2], 20);
    expect(semiMajor0[0]).toBeCloseTo(first.semiMajorMpc[0], 20);
    expect(semiMajor0[1]).toBeCloseTo(first.semiMajorMpc[1], 20);
    expect(semiMajor0[2]).toBeCloseTo(first.semiMajorMpc[2], 20);
    expect(semiMinor0[0]).toBeCloseTo(first.semiMinorMpc[0], 20);
    expect(semiMinor0[1]).toBeCloseTo(first.semiMinorMpc[1], 20);
    expect(semiMinor0[2]).toBeCloseTo(first.semiMinorMpc[2], 20);
    expect(call0[4]).toBe(view.viewportPx);
    expect(call0[5]).toBe(RENDER_ORIGIN_MPC);

    expect(renderer.draw).toHaveBeenCalledTimes(1);
    const [passArg, args] = renderer.draw.mock.calls[0]!;
    const { count } = args;
    const staging = recordsOf(args);
    expect(passArg).toBe(PASS_STUB);
    expect(count).toBe(n);

    // Staging layout for the first conic (instance 0, stride 34): colour + eccentricity at floats
    // 12..15, mean anomaly at 16, fade alpha at 17 (saturated: Mercury's orbit is large from the Sun),
    // viewport at 18..19, clip basis at 20..31, visible arc at 32..33.
    expect(staging[12]).toBeCloseTo(first.color[0]);
    expect(staging[13]).toBeCloseTo(first.color[1]);
    expect(staging[14]).toBeCloseTo(first.color[2]);
    expect(staging[15]).toBeCloseTo(first.eccentricity);
    expect(staging[16]).toBeCloseTo(first.meanAnomalyRad);
    expect(staging[17]).toBe(1);
    expect(staging[18]).toBe(view.viewportPx[0]);
    expect(staging[19]).toBe(view.viewportPx[1]);
  });

  it('the clip basis and viewport reach the packed record', () => {
    // 20..31 (Cc/Ac/Bc, the ribbon vertex stage's screen-space bound) and 18..19 (viewportPx, its
    // divisor): a landmine if left zeroed, since a stray zero turns every ribbon vertex NaN with no
    // visible error anywhere.
    const renderer = makeRendererSpy();
    const view = makeNear0View();

    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view,
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });

    const [, args] = renderer.draw.mock.calls[0]!;
    const staging = recordsOf(args);
    expect(staging[18]).toBe(view.viewportPx[0]);
    expect(staging[19]).toBe(view.viewportPx[1]);
    expect(Array.from(staging.slice(20, 24))).toEqual([301, 302, 303, 0]);
    expect(Array.from(staging.slice(24, 28))).toEqual([401, 402, 403, 0]);
    expect(Array.from(staging.slice(28, 32))).toEqual([501, 502, 503, 0]);
    expect(staging[32]).toBe(601);
    expect(staging[33]).toBe(602);
  });

  it('packs the eye-relative basis and hands the renderer the opaque bodies as occluders', () => {
    // Mercury (conic 0): floats 34..36 are its ellipse centre relative to the
    // camera, in km. The occluder set is per FRAME (`sceneOccluderSpheres`):
    // from a hair off the Sun only the Sun is an opaque sphere — every planet
    // is deep in the glint band — so it is the one sphere, centre −camPos in
    // km and radius its own. A wrong frame or unit fails one of these.
    const renderer = makeRendererSpy();
    const ctx = makeDrawCtx();
    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx,
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });
    const [, args] = renderer.draw.mock.calls[0]!;
    const { occluders } = args;
    const staging = recordsOf(args);
    const first = MERCURY_CONIC;
    const cam = ctx.drawCamPos;
    const kmPerMpc = 1 / SCALE_UNITS.KM_TO_MPC;
    expect(staging[34]).toBeCloseTo((first.centerMpc[0] - cam[0]) * kmPerMpc, 0);
    expect(staging[35]).toBeCloseTo((first.centerMpc[1] - cam[1]) * kmPerMpc, 0);
    expect(staging[36]).toBeCloseTo((first.centerMpc[2] - cam[2]) * kmPerMpc, 0);

    expect(occluders.count).toBe(1);
    const sunRadiusM = innerBoundRadiusM(findByIdOrThrow(SCENE_SUN, 'sun', 'test').surface);
    expect(occluders.spheresKm[0]).toBeCloseTo(-cam[0] * kmPerMpc, 0);
    expect(occluders.spheresKm[1]).toBeCloseTo(0, 3);
    expect(occluders.spheresKm[2]).toBeCloseTo(0, 3);
    expect(occluders.spheresKm[3]).toBeCloseTo(sunRadiusM * SCALE_UNITS.M_TO_KM, 0);
  });

  it('derives the depth frame from the sampled row, km-scaled, and forwards its view', () => {
    // The second occluder channel: the row that last cleared `foreground:0`'s
    // depth. Its f64 `vp` — NOT this view's — scaled by 1000 puts the
    // reconstructed scene distance in the same km the trail points already use.
    const renderer = makeRendererSpy();
    const view = makeNear0View();
    const sampledDepth = makeDepth();
    orbitTrailsPass.draw({
      pass: PASS_STUB,
      view,
      sampledDepth,
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });

    const [, { depth }] = renderer.draw.mock.calls[0]!;
    const { frame: depthFrame, view: depthView } = depth;
    expect(depthView).toBe(DEPTH_VIEW_STUB);
    expect(depthFrame).not.toBeNull();

    const row = sampledDepth.row!;
    expect(row.vp).not.toEqual(view.slab.vp); // the two sources are distinguishable
    const expectedInvMvp = narrowMat4(
      mat4d.inverse(composeBodySlabMvp(row.vp, DEPTH_ROW_EYE_M, 1000)) as Float64Array,
    );
    expect(Array.from(depthFrame!.invMvp)).toEqual(Array.from(expectedInvMvp));
    // Metres ÷ 1000: the eye in the same km frame `invMvp` unprojects into.
    expect(depthFrame!.camPosKm).toEqual([6600, -1200, 340]);
  });

  it('hands the far placeholder, not the sampled view, when no body row cleared the depth', () => {
    // The far-cleared placeholder case (`row === null`), and the
    // `world-mpc` row case: neither carries a body pose to unproject through.
    // A null depth frame must arrive bound to `ctx.renderTargets.farDepthView()`
    // — never the sampled view — so the shader's FAR_DEPTH early-out, not an
    // assumption about that texture's contents, is what makes it safe.
    const renderer = makeRendererSpy();

    orbitTrailsPass.draw({
      pass: PASS_STUB,
      view: makeNear0View(),
      sampledDepth: makeDepth(null),
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });
    expect(renderer.draw.mock.calls[0]![1].depth.frame).toBeNull();
    expect(renderer.draw.mock.calls[0]![1].depth.view).toBe(FAR_DEPTH_VIEW_STUB);

    renderer.draw.mockClear();
    orbitTrailsPass.draw({
      pass: PASS_STUB,
      view: makeNear0View(),
      sampledDepth: makeDepth(makeSlab()),
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });
    expect(renderer.draw.mock.calls[0]![1].depth.frame).toBeNull();
    expect(renderer.draw.mock.calls[0]![1].depth.view).toBe(FAR_DEPTH_VIEW_STUB);
  });

  it("multiplies each group's own fade into that group's per-orbit alpha", () => {
    // Mercury's apparent-size alpha saturates at 1 from the Sun, so each packed alpha is
    // exactly its group's fade. The same row in two groups tells the records apart by order.
    const mercury = BODY_TRAIL_ELEMENTS.find((e) => e.id === 'mercury')!;
    const groups = [
      { show: 'orbitTrails' as const, rows: [mercury], fade: () => 0.5 },
      { show: 'sStarTrails' as const, rows: [mercury], fade: () => 0.25 },
    ];
    const renderer = makeRendererSpy();
    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx: makeDrawCtx(),
      state: makeState(renderer, { groups }),
      renderers: { orbits: renderer } as never,
      sampled: {},
    });
    const [, args] = renderer.draw.mock.calls[0]!;
    const { count } = args;
    const staging = recordsOf(args);
    expect(count).toBe(2);
    expect(staging[17]).toBeCloseTo(0.5);
    expect(staging[RECORD_FLOATS + 17]).toBeCloseTo(0.25);
  });

  it.each([
    ['nothing selected', {}, 1],
    ['the row selected', { select: { type: 'body', id: 'venus' } }, 2],
    ['the row focused', { focus: { type: 'body', id: 'venus' } }, 2],
    ['another body selected', { select: { type: 'body', id: 'mercury' } }, 1],
  ] as const)(
    'draws a selectedOnly row only while it is selected or focused (%s)',
    (_, selection, expected) => {
      const mercury = BODY_TRAIL_ELEMENTS.find((e) => e.id === 'mercury')!;
      const venus = BODY_TRAIL_ELEMENTS.find((e) => e.id === 'venus')!;
      const groups = [
        {
          show: 'orbitTrails' as const,
          rows: [mercury, venus],
          selectedOnly: [venus.id],
          fade: () => 1,
        },
      ];
      const renderer = makeRendererSpy();
      orbitTrailsPass.draw({
        sampledDepth: makeDepth(),
        pass: PASS_STUB,
        view: makeNear0View(),
        ctx: makeDrawCtx(),
        state: makeState(renderer, {
          groups,
          selection: selection as Partial<EngineState['selection']>,
        }),
        renderers: { orbits: renderer } as never,
        sampled: {},
      });
      expect(renderer.draw.mock.calls[0]![1].count).toBe(expected);
    },
  );

  it('rides a moon trail centre on its propagated parent, not the J2000 centre', () => {
    composeMock.mockClear();
    const renderer = makeRendererSpy();
    const view = makeNear0View();

    // An instant ~100 days on: Earth has swung ~98° along its orbit, far from
    // its J2000 spot. The Moon's geocentric trail must ride that moved Earth.
    const simDays = CONST_J2000 + 100;
    const snapshot = deriveBodyStates(simDays);
    const earthPos = snapshot.get(asSceneBodyId('earth'))!.positionMpc;

    // Park the camera AT Earth so the tiny geocentric Moon orbit projects large
    // and survives the apparent-size cull. Heliocentric planet orbits (centred
    // at the far-off Sun) also compose; the Moon is singled out below by being
    // the one conic whose centre rides ~1 AU out on Earth.
    const ctx = {
      snapshot: {
        bodyStates: deriveBodyStates(simDays),
        meshBodies: [],
        sceneBodies: sceneBodiesAt(simDays),
        simDays,
        focusBlend: 0,
        nowMs: 0,
        renderTargets: { farDepthView: () => FAR_DEPTH_VIEW_STUB },
      },
      bodyPose: () => null,
      drawCamPos: [earthPos[0], earthPos[1], earthPos[2]],
      drawPxPerRad: FIXTURE_PX_PER_RAD,
      cam: { distance: 1e-13 },
    } as unknown as FrameView;

    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view,
      ctx,
      state: makeState(renderer),
      renderers: { orbits: renderer } as never,
      sampled: {},
    });

    // Expected Moon centre = Earth's SNAPSHOT position + the Moon's focus-relative offset at t. The
    // parent is READ from the snapshot, NOT re-derived (no mirror); only the Moon's focus-relative
    // offset, which the snapshot does not carry, comes from keplerianEllipse.
    const moonEl = ORBITAL_ELEMENTS.find((e) => e.id === 'moon')!;
    const moonOffset = keplerianEllipse(propagateElements(moonEl, simDays)).centerOffsetMpc;
    const expected: Vec3 = [
      earthPos[0] + moonOffset[0],
      earthPos[1] + moonOffset[1],
      earthPos[2] + moonOffset[2],
    ];

    // The Moon is the unique composed conic centred ~1 AU from the origin (every
    // heliocentric orbit centres near the Sun), so the compose call whose centre
    // sits nearest Earth is the Moon's — independent of whether the layer placed
    // it correctly.
    let moonCenter: Vec3 | undefined;
    let best = Infinity;
    for (const call of composeMock.mock.calls) {
      const c = call[1] as unknown as Vec3;
      const d = Math.hypot(c[0] - earthPos[0], c[1] - earthPos[1], c[2] - earthPos[2]);
      if (d < best) {
        best = d;
        moonCenter = c;
      }
    }
    expect(moonCenter).toBeDefined();
    const moon = moonCenter!;

    expect(moon[0]).toBeCloseTo(expected[0], 18);
    expect(moon[1]).toBeCloseTo(expected[1], 18);
    expect(moon[2]).toBeCloseTo(expected[2], 18);

    const j2000Moon = MOON_CONIC;
    const drift = Math.hypot(
      moon[0] - j2000Moon.centerMpc[0],
      moon[1] - j2000Moon.centerMpc[1],
      moon[2] - j2000Moon.centerMpc[2],
    );
    expect(drift).toBeGreaterThan(1e-13);
  });

  it('trail follows a snapshot position that differs from raw Kepler', () => {
    const simDays = CONST_J2000 + 100;
    const real = deriveBodyStates(simDays);
    const moonEl = BODY_TRAIL_ELEMENTS.find((e) => e.id === 'moon')!;
    const moonState = real.get(asSceneBodyId('moon'))!;
    // 1e6 km off raw Kepler, asymmetric so a dropped axis shows.
    const shiftMpc = [1e6, -4e5, 2.5e5].map((km) => km * SCALE_UNITS.KM_TO_MPC);
    const stubbed: Vec3 = [
      moonState.positionMpc[0] + shiftMpc[0]!,
      moonState.positionMpc[1] + shiftMpc[1]!,
      moonState.positionMpc[2] + shiftMpc[2]!,
    ];
    snapshotOverride.states = new Map(real).set(asSceneBodyId('moon'), {
      ...moonState,
      positionMpc: stubbed,
    });
    try {
      // Eye 100 km off the body. The basis is packed in f32, whose ulp at the Moon's
      // ~4e5 km semi-major axis is 30 m, so 0.1 km is the tightest honest bound; the
      // injected 1e6 km offset is four orders above it.
      const eye: Vec3 = [stubbed[0] + 100 * SCALE_UNITS.KM_TO_MPC, stubbed[1], stubbed[2]];
      const ctx = makeEyeCtx(simDays, eye);
      const renderer = makeRendererSpy();
      orbitTrailsPass.draw({
        sampledDepth: makeDepth(),
        pass: PASS_STUB,
        view: makeNear0View(),
        ctx,
        state: {
          ...makeState(renderer),
          orbitTrailGroups: [{ show: 'orbitTrails', rows: [moonEl], fade: () => 1 }],
        } as unknown as EngineState,
        renderers: { orbits: renderer } as never,
        sampled: {},
      });

      const [, args] = renderer.draw.mock.calls[0]!;
      const { count } = args;
      const staging = recordsOf(args);
      expect(count).toBe(1);
      const { eccentricity, meanAnomalyRad } = propagateElements(moonEl, simDays);
      const eAnom = eccentricAnomalyFromMean(meanAnomalyRad, eccentricity);
      const [cosE, sinE] = [Math.cos(eAnom), Math.sin(eAnom)];
      const kmPerMpc = 1 / SCALE_UNITS.KM_TO_MPC;
      for (let axis = 0; axis < 3; axis++) {
        const bodyKm =
          staging[34 + axis]! + staging[38 + axis]! * cosE + staging[42 + axis]! * sinE;
        expect(Math.abs(bodyKm - (stubbed[axis]! - eye[axis]!) * kmPerMpc)).toBeLessThan(0.1);
      }
    } finally {
      snapshotOverride.states = undefined;
    }
  });

  it('orbitTrailsPass reads the snapshot orbit, not its own propagation', () => {
    // A snapshot whose orbit is 1 rad ahead of the row's own propagation, body on
    // that orbit. Re-propagating would translate the centre by the 1 rad chord
    // (~3.7e5 km); reading the snapshot keeps it at focus + the ellipse offset.
    const simDays = CONST_J2000 + 100;
    const real = deriveBodyStates(simDays);
    const moonEl = BODY_TRAIL_ELEMENTS.find((e) => e.id === 'moon')!;
    const propagated = propagateElements(moonEl, simDays);
    const stubbedOrbit = { ...propagated, meanAnomalyRad: propagated.meanAnomalyRad + 1 };
    const focusMpc = real.get(moonEl.focusId)!.positionMpc;
    const kepler = keplerianPositionMpc(stubbedOrbit);
    const bodyMpc: Vec3 = [
      focusMpc[0] + kepler[0],
      focusMpc[1] + kepler[1],
      focusMpc[2] + kepler[2],
    ];
    snapshotOverride.states = new Map(real).set(asSceneBodyId('moon'), {
      ...real.get(asSceneBodyId('moon'))!,
      positionMpc: bodyMpc,
      orbit: stubbedOrbit,
    });
    try {
      const offset = keplerianEllipse(stubbedOrbit).centerOffsetMpc;
      const expectedCentre: Vec3 = [
        focusMpc[0] + offset[0],
        focusMpc[1] + offset[1],
        focusMpc[2] + offset[2],
      ];
      // Eye 100 km off the expected centre: the packed f32 centre is then ~100 km,
      // whose ulp sits far under the 1 m bound.
      const eye: Vec3 = [
        expectedCentre[0] + 100 * SCALE_UNITS.KM_TO_MPC,
        expectedCentre[1],
        expectedCentre[2],
      ];
      const ctx = makeEyeCtx(simDays, eye);
      const renderer = makeRendererSpy();
      orbitTrailsPass.draw({
        sampledDepth: makeDepth(),
        pass: PASS_STUB,
        view: makeNear0View(),
        ctx,
        state: {
          ...makeState(renderer),
          orbitTrailGroups: [{ show: 'orbitTrails', rows: [moonEl], fade: () => 1 }],
        } as unknown as EngineState,
        renderers: { orbits: renderer } as never,
        sampled: {},
      });

      const [, args] = renderer.draw.mock.calls[0]!;
      const { count } = args;
      const staging = recordsOf(args);
      expect(count).toBe(1);
      const kmPerMpc = 1 / SCALE_UNITS.KM_TO_MPC;
      for (let axis = 0; axis < 3; axis++) {
        const expectedKm = (expectedCentre[axis]! - eye[axis]!) * kmPerMpc;
        expect(Math.abs(staging[34 + axis]! - expectedKm)).toBeLessThan(1e-3);
      }
      expect(staging[16]).toBe(Math.fround(stubbedOrbit.meanAnomalyRad));
    } finally {
      snapshotOverride.states = undefined;
    }
  });

  it('Mimas and Titan trails stay centred on Saturn at the Voyager 1 Saturn flyby', () => {
    // 1980-11-12 23:46 UT. The ΔM channel rides `orbit`, so the trail centre moves off
    // Saturn + centerOffset only by the Cartesian residual (measured ≤ 0.058 a, Mimas).
    // The body-on-trail check reads f32 staging, whose ulp at a ≈ 1.2e6 km is ~0.1 km:
    // 5e-7·a is the honest bound there, not metres.
    const simDays = 2_444_556.490277778;
    const states = deriveBodyStates(simDays);
    const saturnMpc = states.get(asSceneBodyId('saturn'))!.positionMpc;
    const kmPerMpc = 1 / SCALE_UNITS.KM_TO_MPC;
    for (const id of ['mimas', 'titan']) {
      const el = BODY_TRAIL_ELEMENTS.find((e) => e.id === id)!;
      const { positionMpc: bodyMpc, orbit } = states.get(asSceneBodyId(id))!;
      const semiMajorKm = orbit!.semiMajorMpc * kmPerMpc;
      const offset = keplerianEllipse(orbit!).centerOffsetMpc;
      const eye: Vec3 = [bodyMpc[0] + 100 * SCALE_UNITS.KM_TO_MPC, bodyMpc[1], bodyMpc[2]];
      const ctx = makeEyeCtx(simDays, eye);
      const renderer = makeRendererSpy();
      orbitTrailsPass.draw({
        sampledDepth: makeDepth(),
        pass: PASS_STUB,
        view: makeNear0View(),
        ctx,
        state: {
          ...makeState(renderer),
          orbitTrailGroups: [{ show: 'orbitTrails', rows: [el], fade: () => 1 }],
        } as unknown as EngineState,
        renderers: { orbits: renderer } as never,
        sampled: {},
      });

      const [, args] = renderer.draw.mock.calls[0]!;
      const { count } = args;
      const staging = recordsOf(args);
      expect(count).toBe(1);
      const centreOff = [0, 1, 2].map(
        (a) => staging[34 + a]! - (saturnMpc[a]! + offset[a]! - eye[a]!) * kmPerMpc,
      );
      expect(Math.hypot(...centreOff) / semiMajorKm, id).toBeLessThan(0.06);

      const eAnom = eccentricAnomalyFromMean(orbit!.meanAnomalyRad, orbit!.eccentricity);
      const bodyOff = [0, 1, 2].map(
        (a) =>
          staging[34 + a]! +
          staging[38 + a]! * Math.cos(eAnom) +
          staging[42 + a]! * Math.sin(eAnom) -
          (bodyMpc[a]! - eye[a]!) * kmPerMpc,
      );
      expect(Math.hypot(...bodyOff), id).toBeLessThan(5e-7 * semiMajorKm);
    }
  });

  it('stages no conic for the mesh bodies (whale, petunias) even when the Moon trail is emitted', () => {
    // Whale/petunias ride the same Earth focus on an even smaller 400 km ring, so if their rows leaked
    // back into the draw loop they, not the Moon, would be the closest composed conic to Earth.
    composeMock.mockClear();
    const renderer = makeRendererSpy();
    const view = makeNear0View();

    const simDays = CONST_J2000 + 100;
    const earthPos = deriveBodyStates(simDays).get(asSceneBodyId('earth'))!.positionMpc;
    const ctx = {
      snapshot: {
        bodyStates: deriveBodyStates(simDays),
        meshBodies: [],
        sceneBodies: sceneBodiesAt(simDays),
        simDays,
        focusBlend: 0,
        nowMs: 0,
        renderTargets: { farDepthView: () => FAR_DEPTH_VIEW_STUB },
      },
      bodyPose: () => null,
      drawCamPos: [earthPos[0], earthPos[1], earthPos[2]],
      drawPxPerRad: FIXTURE_PX_PER_RAD,
      cam: { distance: 1e-13 },
    } as unknown as FrameView;

    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view,
      ctx,
      state: makeState(renderer),
      renderers: { orbits: renderer } as never,
      sampled: {},
    });

    const moonEl = ORBITAL_ELEMENTS.find((e) => e.id === 'moon')!;
    const moonOffset = keplerianEllipse(propagateElements(moonEl, simDays)).centerOffsetMpc;
    const moonDistMpc = Math.hypot(moonOffset[0], moonOffset[1], moonOffset[2]);

    let closestDistMpc = Infinity;
    for (const call of composeMock.mock.calls) {
      const c = call[1] as unknown as Vec3;
      const d = Math.hypot(c[0] - earthPos[0], c[1] - earthPos[1], c[2] - earthPos[2]);
      closestDistMpc = Math.min(closestDistMpc, d);
    }
    expect(composeMock.mock.calls.length).toBeGreaterThan(0);
    expect(closestDistMpc / moonDistMpc).toBeCloseTo(1, 6);
  });

  it('S-star trails are gated off when the camera is in the solar system', () => {
    // The payoff of the per-region reach. A camera at the Sun draws the planet
    // trails and must pack none of the 39 S-star conics: they sit 8.178e-3 Mpc
    // away and the widest of them subtends ~0.04 px there, deep under CULL_PX.
    // A single scene-wide orbit extent would have handed the whole table the
    // S-stars' envelope and kept them in the batch from every near-Sun pose.
    composeMock.mockClear();
    const renderer = makeRendererSpy();
    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });

    // Every S-star conic centres within its own a·e of Sgr A* (1.4e-7 Mpc at the
    // widest), so a 1e-4 Mpc window around the anchor catches all 39 and no
    // heliocentric or geocentric orbit — those centre within ~1.5e-9 Mpc of the
    // render origin, four decades of separation away.
    const sgrAPos = deriveBodyStates(CONST_J2000).get('galactic-centre')!.positionMpc;
    const galacticCentreConics = composeMock.mock.calls.filter((call) => {
      const c = call[1] as unknown as Vec3;
      return Math.hypot(c[0] - sgrAPos[0], c[1] - sgrAPos[1], c[2] - sgrAPos[2]) < 1e-4;
    });

    expect(composeMock.mock.calls.length).toBeGreaterThan(0);
    expect(galacticCentreConics).toHaveLength(0);
  });

  it('culls every orbit and skips the draw when all are deep sub-pixel', () => {
    composeMock.mockClear();
    const renderer = makeRendererSpy();
    const farCtx = {
      snapshot: {
        bodyStates: deriveBodyStates(CONST_J2000),
        simDays: CONST_J2000,
        focusBlend: 0,
        nowMs: 0,
        meshBodies: [],
        sceneBodies: sceneBodiesAt(CONST_J2000),
        renderTargets: { farDepthView: () => FAR_DEPTH_VIEW_STUB },
      },
      bodyPose: () => null,
      drawCamPos: [1, 0, 0],
      drawPxPerRad: FIXTURE_PX_PER_RAD,
      cam: { distance: 1 },
    } as unknown as FrameView;
    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx: farCtx,
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });
    expect(renderer.draw).not.toHaveBeenCalled();
    expect(composeMock).not.toHaveBeenCalled(); // culled before composing Ginv
  });

  it('an eSpan <= 0 arc (whole orbit behind the camera) drops that one instance from the packed count', () => {
    // The mock normally hands back a constant [601, 602] arc, so this pins
    // the layer's OWN `if (arc[1] <= 0) continue`, not composeOrbitConic's
    // real math (covered separately).
    const renderer = makeRendererSpy();
    const view = makeNear0View();
    composeMock.mockClear();
    renderer.draw.mockClear();

    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view,
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });
    const baselineCount = renderer.draw.mock.calls[0]![1].count;
    expect(baselineCount).toBeGreaterThan(1); // need a second composed orbit to single out below

    const defaultImpl = composeMock.getMockImplementation() as unknown as (
      ...args: unknown[]
    ) => void;
    let call = 0;
    composeMock.mockImplementation((...args: unknown[]) => {
      call++;
      if (call === 2) writeSentinels([0, 0])(...args);
      else defaultImpl(...args);
    });
    renderer.draw.mockClear();

    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view,
      ctx: makeDrawCtx(),
      state: makeState(renderer),
      renderers: {
        orbits: renderer,
      } as never,
      sampled: {},
    });
    expect(renderer.draw.mock.calls[0]![1].count).toBe(baselineCount - 1);

    composeMock.mockImplementation(defaultImpl); // restore the default for later tests
  });

  it('declares the impostor overlay renderer only while the overlay is on', () => {
    // A declared renderer is compiled by the executor, so off must not name it.
    const renderer = makeRendererSpy();
    const impostor = { label: 'impostor' };
    const declared = (impostorOn: boolean) => {
      const state = makeState(renderer, { impostorOn });
      (state.gpu as unknown as Record<string, unknown>).orbitTrailImpostorRenderer = impostor;
      return orbitTrailsPass.drawRenderers!(state);
    };
    expect(declared(false)).toEqual({ orbits: renderer });
    expect(declared(true)).toEqual({ orbits: renderer, impostor });
  });

  it('hands the declared impostor to the draw', () => {
    const renderer = makeRendererSpy();
    const impostor = { label: 'impostor' };
    orbitTrailsPass.draw({
      sampledDepth: makeDepth(),
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx: makeDrawCtx(),
      state: makeState(renderer, { impostorOn: true }),
      renderers: { orbits: renderer, impostor } as never,
      sampled: {},
    });
    expect(renderer.draw.mock.calls[0]![1].impostor).toBe(impostor);
  });
});
