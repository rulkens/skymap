import { fake } from '../../../../helpers/fake';
/**
 * bodyGlintsPass — the sub-pixel body glint content row. Pinned: the zero-brightness skip
 * (`feedback_opacity_zero_no_render`: an unlit far-side body is NOT packed, a mid-fade LIT one is,
 * brightness strictly in (0, 1)) and the f64 rebase seam (the renderer gets CAMERA-RELATIVE
 * anchors paired with the REBASED view-projection, not raw anchors through the f32 `view.vp`).
 * Fixtures sit on the +x axis so apparent-size regime and phase are unambiguous rather than
 * round numbers a unit bug could accidentally satisfy.
 */

import { positionedBodiesOf } from '../../../../helpers/frame/positionedBodiesOf';
import { beforeEach, describe, it, expect, vi } from 'vitest';

import { bodyGlintsPass } from '../../../../../src/layers/body/glints/passes/bodyGlintsPass';
import { FOREGROUND_MAX_DISTANCE_MPC } from '../../../../../src/data/rendering/foregroundMaxDistance';
import { SOLAR_SYSTEM_CAPTION_RECEDE } from '../../../../../src/data/bands/solarSystemCaptionRecede';
import { SCALE_FADE_BANDS } from '../../../../../src/data/scaleFadeBands';
import { fadeBand } from '../../../../../src/utils/math/fadeBand';
import { rebaseViewProj } from '../../../../../src/utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../../src/utils/math/narrowMat4';
import { packPickWord } from '../../../../../src/data/selectionEncoding';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { makeSlab } from '../../../../fixtures/makeSlab';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { BodyGlintRenderer } from '../../../../../src/services/gpu/renderers/bodies/@types/BodyGlintRenderer';
import type { BodyPickRenderer } from '../../../../../src/services/gpu/renderers/bodies/@types/BodyPickRenderer';
import type { BodyGlint } from '../../../../../src/@types/rendering/BodyGlint';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { BodyRuntime } from '../../../../../src/layers/body/@types/BodyRuntime';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import { sceneBodyStates } from '../../../../../src/services/engine/frame/sceneBodyStates';
import { seededBodyStates } from '../../../../helpers/frame/seededBodyStates';
import type { SceneBody } from '../../../../../src/@types/scene/SceneBody';
import type { PlanetBody } from '../../../../../src/@types/scene/PlanetBody';
import type { BodyState } from '../../../../../src/@types/scene/BodyState';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { viewBandOf } from '../../../../../src/services/engine/presentation/viewBandOf';
import { APP_VISIBILITY_REGISTRY } from '../../../../../src/compositions/appVisibility';
import { bodyPickCodes } from '../../../../support/layerPickCodes';
import { residentMapsRuntime } from '../../../../helpers/residentMapsRuntime';

type PickArgs = {
  vp: Float32Array;
  viewportPx: readonly [number, number];
  points: readonly { posRelCamMpc: Vec3; packedId: number; bandClass?: number }[];
  variant?: 'sceneStar' | 'glint';
};
const { glintSpy, pickSpy } = vi.hoisted(() => ({
  glintSpy:
    vi.fn<
      (
        pass: GPURenderPassEncoder,
        instances: readonly BodyGlint[],
        viewProj: Float32Array,
        viewportPx: readonly [number, number],
      ) => void
    >(),
  pickSpy: vi.fn<(pass: GPURenderPassEncoder, args: PickArgs) => void>(),
}));
beforeEach(() => {
  glintSpy.mockClear();
  pickSpy.mockClear();
});
vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyGlints', () => ({
  drawBodyGlints: (...[pass, , ...rest]: unknown[]) =>
    (glintSpy as (...a: unknown[]) => void)(pass, ...rest),
}));
vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyPickPoints', () => ({
  drawBodyPickPoints: (pass: unknown, _pick: unknown, args: unknown) =>
    (pickSpy as (...a: unknown[]) => void)(pass, args),
}));

// Codes from 40 up: a stamp that packs a catalog value fails every id match below.
const PICK_CODES = bodyPickCodes();

// Where the solar-system captions have faded out.
const CAPTION_GONE_MPC = SOLAR_SYSTEM_CAPTION_RECEDE.out[1];

// `makeCtx` pins the body-state snapshot to the fixture bodies, reusing each record's own
// refs so the `toBe(...)` assertions hold.
vi.mock('../../../../../src/services/engine/frame/sceneBodyStates', () => ({
  sceneBodyStates: vi.fn(),
}));

type SeededPlanet = PlanetBody & Pick<BodyState, 'positionMpc' | 'orientation'>;

const KM = SCALE_UNITS.KM_TO_MPC;
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1] as SeededPlanet['orientation'];

// Camera 1e6 km down +x from the Sun (at the origin) — deep inside the
// solar-system label cutoff, so the glint backdrop fade is fully on.
const CAM_KM = 1_000_000;
const CAM_POS: Vec3 = [CAM_KM * KM, 0, 0];

/**
 * A body on the +x axis at `posKm` km from the Sun. With the
 * camera 1e6 km out and both bodies 1e5 km from it, a 160 km radius subtends
 * ~2 px — a mid-fade glint (sub-3 px, so in the glints branch; above 1 px, so
 * the cross-fade is partial). A body FARTHER from the Sun than the camera is lit
 * (camera on the sunlit side); one CLOSER than the camera shows its unlit far
 * side (camera beyond it along the sun ray).
 */
function bodyAt(id: string, posKm: number, albedo: Vec3): SeededPlanet {
  return {
    id: asSceneBodyId(id),
    label: id,
    captionKind: 'planet',
    positionMpc: [posKm * KM, 0, 0],
    resolvePx: 3,
    surface: { datumRadiusM: 160000, reliefM: [0, 0] },
    albedo,
    orientation: IDENTITY,
  };
}

// Real `SCENE_PLANETS` ids: core takes its own bodies by id (`coreSceneBodyIds`).
// LIT: 1.1e6 km out (farther than the camera) → camera between Sun and body →
// full phase. Mid-fade size, bright albedo.
const LIT = bodyAt('saturn', 1_100_000, [0.8, 0.8, 0.8]);
// UNLIT: 0.9e6 km out (closer than the camera) → camera beyond it along the sun
// ray → new phase, and under 1 px (no disc to ease to) → zero brightness → skipped.
const UNLIT: SeededPlanet = {
  ...bodyAt('neptune', 900_000, [0.8, 0.8, 0.8]),
  surface: { datumRadiusM: 40000, reliefM: [0, 0] },
};

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

// 720-px viewport, 60° fovY, tangent-exact.
const FIXTURE_PX_PER_RAD = 720 / (2 * Math.tan(Math.PI / 3 / 2));

function makeCtx(
  camPos: Readonly<Vec3>,
  planets: readonly SeededPlanet[],
  meshBodies: readonly SceneBody[] = [],
  earth?: SeededPlanet,
): FrameView {
  const bodyStates = seededBodyStates(0, earth ? [...planets, earth] : planets);
  vi.mocked(sceneBodyStates).mockReturnValue(bodyStates);
  return fake<FrameView>({
    snapshot: {
      meshBodies,
      sceneBodies: positionedBodiesOf([...planets, ...meshBodies]),
      bodyStates,
    },
    cam: { distance: Math.hypot(camPos[0], camPos[1], camPos[2]) },
    drawCamPos: camPos,
    drawPxPerRad: FIXTURE_PX_PER_RAD,
  });
}

/** A SlabView whose f64 `slab.vp` and f32 `vp` are deliberately DIFFERENT
 *  arrays, so identity checks reveal which one the layer threads. */
function makeNear0View(camPos: Vec3): SlabView {
  const f64Vp = Float64Array.from({ length: 16 }, (_, i) => i + 0.5);
  const f32Vp = new Float32Array(16);
  const slab: Slab = makeSlab({ vp: f64Vp });
  return {
    slab,
    vp: f32Vp,
    camPos,
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

const makeRenderer = () => fake<BodyGlintRenderer>({});

const SETTINGS = {
  starCatalogs: { sizePx: 4.7, brightness: 1, exposureNearX: 1, exposureMidX: 1, exposureFarX: 1 },
};
const STATE = fake<EngineState>({ gpu: {}, settings: SETTINGS });

/** The pass over a runtime holding `renderer`; no surface map is resident (the
 *  glints branch is decided by apparent size before residency anyway). */
function glintsWith(renderer: BodyGlintRenderer) {
  return bodyGlintsPass(
    fake<BodyRuntime>({
      pickCodes: PICK_CODES,
      bodyGlintRenderer: renderer,
      ...residentMapsRuntime(),
    }),
  );
}

const GLINTS = glintsWith(makeRenderer());

describe('bodyGlintsPass.enabled', () => {
  it('is true with a sub-pixel body inside the backdrop band', () => {
    expect(
      GLINTS.enabled({
        state: STATE,
        ctx: makeCtx(CAM_POS, [LIT, UNLIT]),
        view: makeNear0View(CAM_POS),
        sampledDepth: null,
      }),
    ).toBe(true);
  });
});

describe('bodyGlintsPass.enabled — far dissolve (the bite)', () => {
  it('stays on mid-dissolve but LEAVES the pass plan past the backdrop goneAt while still inside the foreground gate', () => {
    // `bodyGlint` only has a NEAR handoff (3→1 px), so without the `bodyGlintBackdrop`
    // far-dissolve the glints draw at full brightness out to the coarse foreground gate, all ~22
    // collapsing onto one dot. Once the band zeroes the layer must LEAVE the pass plan.
    const backdrop = SCALE_FADE_BANDS.bodyGlintBackdrop;
    const dMid = (backdrop.fullAt + backdrop.goneAt) / 2; // mid fade → band in (0,1)
    const dGone = backdrop.goneAt * 2; // past goneAt → band 0
    expect(dGone).toBeLessThan(FOREGROUND_MAX_DISTANCE_MPC);
    expect(fadeBand(backdrop, dMid)).toBeGreaterThan(0);
    expect(fadeBand(backdrop, dGone)).toBe(0);

    // One body a hair off the Sun: deeply sub-pixel from BOTH cameras (each is
    // astronomically farther out), so it sits in the glints branch either way and
    // the far-dissolve band is the sole thing that flips `enabled`.
    const glint = bodyAt('mars', 1, [0.6, 0.32, 0.23]);

    expect(
      GLINTS.enabled({
        state: STATE,
        ctx: makeCtx([dMid, 0, 0], [glint]),
        view: makeNear0View(CAM_POS),
        sampledDepth: null,
      }),
    ).toBe(true);
    expect(
      GLINTS.enabled({
        state: STATE,
        ctx: makeCtx([dGone, 0, 0], [glint]),
        view: makeNear0View(CAM_POS),
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('bodyGlintsPass.draw — far-dissolve brightness scaling', () => {
  it('scales the packed glint brightness by the backdrop band (identical geometry, only camera-origin distance differs)', () => {
    // Two cameras at DIFFERENT origin distances, the body pinned the SAME small offset beyond
    // each: camera→body geometry (size, phase) is identical, so only the far-dissolve band (keyed on
    // camera-origin distance) can change the packed brightness; a missing backdrop multiply would
    // leave the two equal.
    const backdrop = SCALE_FADE_BANDS.bodyGlintBackdrop;
    const OFF = 1e5 * KM; // ~2 px glint at radius 160 km, like the LIT fixture
    const dFull = backdrop.fullAt * 0.5; // full band → backdrop 1
    const dMid = (backdrop.fullAt + backdrop.goneAt) / 2; // mid fade → backdrop in (0,1)
    expect(fadeBand(backdrop, dFull)).toBe(1);
    const midFade = fadeBand(backdrop, dMid);
    expect(midFade).toBeGreaterThan(0);
    expect(midFade).toBeLessThan(1);

    const brightnessAt = (camX: number): number => {
      const camPos: Vec3 = [camX, 0, 0];
      const body: SeededPlanet = {
        id: asSceneBodyId('jupiter'),
        label: 'jupiter',
        captionKind: 'planet',
        positionMpc: [camX + OFF, 0, 0], // just beyond the camera → lit, ~2 px glint
        resolvePx: 3,
        surface: { datumRadiusM: 160000, reliefM: [0, 0] },
        albedo: [0.8, 0.8, 0.8],
        orientation: IDENTITY,
      };
      const renderer = makeRenderer();
      glintsWith(renderer).draw({
        pass: PASS_STUB,
        view: makeNear0View(camPos),
        ctx: makeCtx(camPos, [body]),
        state: STATE,
        renderers: {
          bodyGlintRenderer: renderer,
        } as never,
        sampled: {},
        sampledDepth: null,
      });
      const [, instances] = glintSpy.mock.lastCall!;
      expect(instances).toHaveLength(1);
      return instances[0]!.color[0];
    };

    const full = brightnessAt(dFull);
    const mid = brightnessAt(dMid);
    expect(mid).toBeLessThan(full);
    expect(mid).toBeCloseTo(full * midFade, 9);
  });
});

describe('bodyGlintsPass.pickEnabled (Bug B — Earth-stamp-only frame stays in the pick pass)', () => {
  // With NO glints `enabled` is false, but the Earth caption stamp still rides this layer's pick
  // pass, so the pick gate is WIDER than the draw gate: glints present OR Earth within caption range.
  const earthWithinGate: SeededPlanet = {
    id: asSceneBodyId('earth'),
    label: 'Earth',
    captionKind: 'planet',
    positionMpc: [1_100_000 * KM, 0, 0],
    resolvePx: 3,
    surface: { datumRadiusM: 6371000, reliefM: [0, 0] },
    albedo: [0.2, 0.4, 0.8],
    orientation: IDENTITY,
  };
  const camWithin: Vec3 = [1e-6, 0, 0]; // inside the caption gate
  const camBeyond: Vec3 = [CAPTION_GONE_MPC * 2, 0, 0];

  it('is true when Earth is seeded within the caption gate even with an empty glints branch — while enabled is false', () => {
    const view = makeNear0View(camWithin);
    expect(
      GLINTS.enabled({
        state: STATE,
        ctx: makeCtx(camWithin, [], [], earthWithinGate),
        view,
        sampledDepth: null,
      }),
    ).toBe(false);
    expect(
      GLINTS.pickEnabled!({
        state: STATE,
        ctx: makeCtx(camWithin, [], [], earthWithinGate),
        view,
        sampledDepth: null,
      }),
    ).toBe(true);
  });

  it('is false past the backdrop dissolve outside the caption range, even with glints', () => {
    // Every glint `drawPick` would stamp there has dissolved, so the row has nothing to pick.
    expect(
      GLINTS.pickEnabled!({
        state: STATE,
        ctx: makeCtx(camBeyond, [LIT], [], earthWithinGate),
        view: makeNear0View(camBeyond),
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('is false beyond the caption gate with no glints', () => {
    expect(
      GLINTS.pickEnabled!({
        state: STATE,
        ctx: makeCtx(camBeyond, [], [], earthWithinGate),
        view: makeNear0View(camBeyond),
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('bodyGlintsPass.draw', () => {
  it('skips the zero-brightness (unlit far side) body and packs only the lit mid-fade one', () => {
    const renderer = makeRenderer();
    const view = makeNear0View(CAM_POS);

    glintsWith(renderer).draw({
      pass: PASS_STUB,
      view,
      ctx: makeCtx(CAM_POS, [LIT, UNLIT]),
      state: STATE,
      renderers: {
        bodyGlintRenderer: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });

    expect(glintSpy).toHaveBeenCalledTimes(1);
    const [passArg, instances, vpArg, viewportArg] = glintSpy.mock.calls[0]!;
    expect(passArg).toBe(PASS_STUB);
    expect(instances).toHaveLength(1);
    // The single glint's brightness is a strict fraction in (0, 1): the
    // phase term (full phase = 1) × size × albedo × the partial cross-fade.
    const { brightness } = instances[0]!;
    expect(brightness).toBeGreaterThan(0);
    expect(brightness).toBeLessThan(1);
    // The LIT body survived: its rebased +x anchor is positive (farther from the Sun than the camera).
    expect(instances[0]!.position[0]).toBeGreaterThan(0);
    expect(instances[0]!.position[0]).toBeCloseTo(LIT.positionMpc[0] - CAM_POS[0], 20);

    // The vp is the f32 narrow of the f64 rebase — NOT the raw f32 view.vp.
    expect(vpArg).not.toBe(view.vp);
    expect(vpArg).toEqual(narrowMat4(rebaseViewProj(view.slab.vp, CAM_POS)));
    expect(viewportArg).toBe(view.viewportPx);
  });

  it('is a no-op when every glint is unlit (nothing packed → no draw)', () => {
    const renderer = makeRenderer();
    glintsWith(renderer).draw({
      pass: PASS_STUB,
      view: makeNear0View(CAM_POS),
      ctx: makeCtx(CAM_POS, [UNLIT]),
      state: STATE,
      renderers: {},
      sampled: {},
      sampledDepth: null,
    });
    expect(glintSpy).not.toHaveBeenCalled();
  });
});

// Real seed ids so `seedIndexOfBody(id, SCENE_PLANETS)` resolves to a stable index. JUPITER sits
// farther from the Sun than the camera (lit), MARS closer (unlit far side, brightness → 0); radius
// 160 km at ~1e5 km keeps both sub-3 px.
const JUPITER = bodyAt('jupiter', 1_100_000, [0.8, 0.8, 0.8]); // SCENE_PLANETS index 3
const MARS = bodyAt('mars', 900_000, [0.6, 0.32, 0.23]); // SCENE_PLANETS index 2, unlit phase
// An id absent from SCENE_PLANETS, as every mesh body's is: seedIndexOfBody returns −1,
// so it is DROPPED (a packed id from −1 would alias body 0).
const UNKNOWN = bodyAt('not-a-planet', 1_050_000, [0.5, 0.5, 0.5]);

const makePickRenderer = () => fake<BodyPickRenderer>({});

// A resolved Earth 1.1e6 km down +x — with the camera at 1e6 km its apparent
// diameter is many px, so `earthPass.enabled` (the SAME predicate the Earth
// stamp is gated on) holds and the stamp is emitted.
const EARTH_RESOLVED: SeededPlanet = {
  id: asSceneBodyId('earth'),
  label: 'Earth',
  captionKind: 'planet',
  positionMpc: [1_100_000 * KM, 0, 0],
  resolvePx: 3,
  surface: { datumRadiusM: 6371000, reliefM: [0, 0] },
  albedo: [0.2, 0.4, 0.8],
  orientation: IDENTITY,
};

function makePickState(bodyPickRenderer: BodyPickRenderer): EngineState {
  return fake<EngineState>({ gpu: { bodyPickRenderer }, settings: SETTINGS });
}

describe('bodyGlintsPass.drawPick', () => {
  it('WITHIN the caption gate picks BOTH the lit and the invisible (unlit) glint, dropping unknowns', () => {
    // The camera sits inside CAPTION_GONE_MPC, so every body's LABEL is on and
    // pick follows the LABEL, not the glint's brightness: unlit MARS is still picked, as is lit JUPITER.
    // UNKNOWN is not in the seed table (it rides the frame's mesh bodies) → dropped regardless.
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);
    const view = makeNear0View(CAM_POS);

    GLINTS.drawPick!({
      pass: PASS_STUB,
      view,
      ctx: makeCtx(CAM_POS, [JUPITER, MARS], [UNKNOWN]),
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    });

    expect(pickSpy).toHaveBeenCalledTimes(1);
    const [passArg, args] = pickSpy.mock.calls[0]!;
    expect(passArg).toBe(PASS_STUB);

    expect(args.points).toHaveLength(3);

    // Jupiter is seed index 3 in the planet table.
    const jupiter = args.points.find(
      (p) => p.packedId === packPickWord(PICK_CODES.pickCodeOf('planet'), 3),
    )!;
    expect(jupiter).toBeDefined();
    // A heliocentric planet carries the PLANET priority class (1) — the datum the
    // glint variant maps to its own depth band so Jupiter out-picks its moons.
    expect(jupiter.bandClass).toBe(1);
    expect(jupiter.posRelCamMpc[0]).toBeCloseTo(JUPITER.positionMpc[0] - CAM_POS[0], 20);

    // The invisible (unlit) MARS IS clickable inside the caption gate — pick follows
    // the label. Mars is a heliocentric planet, so it carries class 1 too.
    const mars = args.points.find(
      (p) => p.packedId === packPickWord(PICK_CODES.pickCodeOf('planet'), 2),
    )!;
    expect(mars).toBeDefined();
    expect(mars.bandClass).toBe(1);

    // The vp is the f32 narrow of the f64 rebase — NOT the raw f32 view.vp.
    expect(args.vp).not.toBe(view.vp);
    expect(args.vp).toEqual(narrowMat4(rebaseViewProj(view.slab.vp, CAM_POS)));
    expect(args.viewportPx).toBe(view.viewportPx);
  });

  it('BEYOND the caption gate skips the invisible (unlit) glint — pick reverts to glint visibility', () => {
    // Past CAPTION_GONE_MPC no label invites the click, so pick follows glint
    // visibility. Camera parked 2× the caption gate down +x; a 160 km MARS between the Sun and the
    // camera is sub-pixel (→ glints branch) AND unlit, so it is skipped.
    const marsFar: SeededPlanet = {
      id: asSceneBodyId('mars'),
      label: 'mars',
      captionKind: 'planet',
      positionMpc: [CAPTION_GONE_MPC, 0, 0],
      resolvePx: 3,
      surface: { datumRadiusM: 160000, reliefM: [0, 0] },
      albedo: [0.6, 0.32, 0.23],
      orientation: IDENTITY,
    };
    const camFar: Vec3 = [CAPTION_GONE_MPC * 2, 0, 0];
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);

    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(camFar),
      ctx: makeCtx(camFar, [marsFar]),
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    });

    const [, args] = pickSpy.mock.calls[0]!;
    expect(args.points).toHaveLength(0);
  });

  it('BEYOND the caption gate drops even a LIT glint once the backdrop has dissolved (far dissolve narrows pick past the label range)', () => {
    // Past the label range pick follows the glint's DRAWN brightness, which folds the far-dissolve
    // backdrop: a LIT ~2 px planet past the caption gate has fully dissolved (backdrop 0), so `draw`
    // packs nothing and its pick footprint must go too. A pick brightness omitting the backdrop would
    // keep it clickable.
    const camFar: Vec3 = [CAPTION_GONE_MPC * 2, 0, 0];
    expect(camFar[0]).toBeLessThan(FOREGROUND_MAX_DISTANCE_MPC);
    expect(fadeBand(SCALE_FADE_BANDS.bodyGlintBackdrop, camFar[0])).toBe(0);
    const litFar: SeededPlanet = {
      id: asSceneBodyId('jupiter'),
      label: 'jupiter',
      captionKind: 'planet',
      positionMpc: [camFar[0] + 1e5 * KM, 0, 0], // just beyond the camera → lit, ~2 px glint
      resolvePx: 3,
      surface: { datumRadiusM: 160000, reliefM: [0, 0] },
      albedo: [0.8, 0.8, 0.8],
      orientation: IDENTITY,
    };
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);

    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(camFar),
      ctx: makeCtx(camFar, [litFar]),
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    });

    const [, args] = pickSpy.mock.calls[0]!;
    expect(args.points).toHaveLength(0);
  });

  it('requests the glint pick variant (so glints collapse onto the shallow priority band)', () => {
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);
    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(CAM_POS),
      ctx: makeCtx(CAM_POS, [JUPITER]),
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    });
    const [, args] = pickSpy.mock.calls[0]!;
    expect(args.variant).toBe('glint');
  });

  it('emits the Earth stamp with the EARTH class (0) inside the caption gate, so Earth out-picks every glint', () => {
    // Two lit io/jupiter glints plus a resolved Earth inside the caption gate. Earth rides
    // earthPass, so the layer emits its stamp gated on the caption range. Priority is the per-instance
    // bandClass (0 earth beats 1 planet beats 2 moon, an unconditional depth win), not list order.
    const IO_LIT = bodyAt('io', 1_120_000, [0.8, 0.8, 0.8]); // seed index 10, lit — a MOON
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);
    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(CAM_POS),
      ctx: makeCtx(CAM_POS, [JUPITER, IO_LIT], [], EARTH_RESOLVED),
      state,
      renderers: { picks: state.gpu.bodyPickRenderer } as never,
    });

    const [, args] = pickSpy.mock.calls[0]!;
    expect(args.points).toHaveLength(3);

    const byId = (code: number, idx: number) =>
      args.points.find((p) => p.packedId === packPickWord(code, idx))!;
    const earthPt = byId(PICK_CODES.pickCodeOf('earth'), 0);
    expect(earthPt.bandClass).toBe(0);
    expect(byId(PICK_CODES.pickCodeOf('planet'), 3).bandClass).toBe(1); // Jupiter — planet
    expect(byId(PICK_CODES.pickCodeOf('planet'), 10).bandClass).toBe(2); // Io — moon
    expect(earthPt.posRelCamMpc[0]).toBeCloseTo(EARTH_RESOLVED.positionMpc[0] - CAM_POS[0], 20);
  });

  it('omits the Earth stamp when the camera is beyond the caption gate', () => {
    const pickRenderer2 = makePickRenderer();
    const camFar: Vec3 = [CAPTION_GONE_MPC * 2, 0, 0];
    const farEarth = makePickState(pickRenderer2);
    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(camFar),
      ctx: makeCtx(camFar, [], [], EARTH_RESOLVED),
      state: farEarth,
      renderers: { picks: farEarth.gpu.bodyPickRenderer } as never,
    });
    const [, argsB] = pickSpy.mock.calls[0]!;
    expect(
      argsB.points.some((p) => p.packedId === packPickWord(PICK_CODES.pickCodeOf('earth'), 0)),
    ).toBe(false);
  });

  it('emits the Earth stamp beyond the 1 px sphere cull while inside the caption gate (Bug B)', () => {
    // Earth's sphere pick dies at the SUB_PIXEL_BODY_CULL_PX 1 px cull but its caption stays on
    // out to CAPTION_GONE_MPC. 1e-6 Mpc from a 6371 km Earth is ~1e-7 px
    // (earthPass.enabled is FALSE) yet inside the caption gate; no planets are seeded, so the Earth
    // stamp is the ONLY pick point.
    const earthSubPixel: SeededPlanet = {
      id: asSceneBodyId('earth'),
      label: 'Earth',
      captionKind: 'planet',
      positionMpc: [1_100_000 * KM, 0, 0],
      resolvePx: 3,
      surface: { datumRadiusM: 6371000, reliefM: [0, 0] },
      albedo: [0.2, 0.4, 0.8],
      orientation: IDENTITY,
    };
    const camMid: Vec3 = [1e-6, 0, 0]; // deep past the 1 px cull, deep inside the caption gate
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);

    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(camMid),
      ctx: makeCtx(camMid, [], [], earthSubPixel),
      state,
      renderers: { picks: state.gpu.bodyPickRenderer } as never,
    });

    const [, args] = pickSpy.mock.calls[0]!;
    const earthPt = args.points.find(
      (p) => p.packedId === packPickWord(PICK_CODES.pickCodeOf('earth'), 0),
    );
    expect(earthPt).toBeDefined();
    expect(earthPt!.bandClass).toBe(0);
    expect(args.points).toHaveLength(1);
  });

  it('tags a planet with class 1 and its moons with class 2 (priority is the class, not order)', () => {
    // A planet plus two lit moons. Priority is the per-instance bandClass (planet 1 out-picks
    // moons 2), not list order; classified through the element table (focusId).
    const IO_LIT = bodyAt('io', 1_120_000, [0.8, 0.8, 0.8]); // index 10, moon of Jupiter
    const EUROPA_LIT = bodyAt('europa', 1_140_000, [0.8, 0.8, 0.8]); // index 11, moon of Jupiter
    const pickRenderer = makePickRenderer();
    const state = makePickState(pickRenderer);
    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(CAM_POS),
      ctx: makeCtx(CAM_POS, [JUPITER, IO_LIT, EUROPA_LIT]),
      state,
      renderers: { picks: state.gpu.bodyPickRenderer } as never,
    });

    const [, args] = pickSpy.mock.calls[0]!;
    const classOf = (idx: number) =>
      args.points.find((p) => p.packedId === packPickWord(PICK_CODES.pickCodeOf('planet'), idx))!
        .bandClass;
    expect(classOf(3)).toBe(1); // Jupiter — heliocentric planet
    expect(classOf(10)).toBe(2); // Io — satellite moon
    expect(classOf(11)).toBe(2); // Europa — satellite moon
  });
});

describe('bodyGlintsPass Earth stamp follows the Earth caption band', () => {
  // The orbit distance disagrees with the eye's distance from the Sun at every pose, so a
  // stamp gated on anything but the caption's own band lands on the wrong side.
  it.each([
    [CAPTION_GONE_MPC / 4, CAPTION_GONE_MPC * 2, true],
    [CAPTION_GONE_MPC * 0.75, CAPTION_GONE_MPC * 2, true],
    [CAPTION_GONE_MPC * 1.5, 1e-9, false],
  ])('eye %f Mpc from the Sun, orbit distance %f Mpc', (eyeMpc, orbitMpc, captioned) => {
    const eye: Vec3 = [eyeMpc, 0, 0];
    const ctx: FrameView = {
      ...makeCtx(eye, [], [], EARTH_RESOLVED),
      cam: { distance: orbitMpc } as FrameView['cam'],
    };
    const pickRenderer = makePickRenderer();
    GLINTS.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(eye),
      ctx,
      state: makePickState(pickRenderer),
      renderers: {
        picks: pickRenderer,
      } as never,
    });

    const [, args] = pickSpy.mock.calls[0]!;
    const stamped = args.points.some(
      (p) => p.packedId === packPickWord(PICK_CODES.pickCodeOf('earth'), 0),
    );
    expect(viewBandOf(APP_VISIBILITY_REGISTRY, 'label:body', 'earth', ctx) > 0).toBe(captioned);
    expect(stamped).toBe(captioned);
    expect(
      GLINTS.pickEnabled!({ state: STATE, ctx, view: makeNear0View(eye), sampledDepth: null }),
    ).toBe(captioned);
  });
});
