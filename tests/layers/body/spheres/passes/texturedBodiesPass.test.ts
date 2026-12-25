import { fake } from '../../../../helpers/fake';
/**
 * texturedBodiesPass — the `textured` branch of the body partition, one `'body'`-slab row per body.
 * Pinned: the f64 seam (MVP from `view.slab.vp`, NOT the f32 `view.vp`; pose off `ctx.bodyPose`); the
 * partition gate (a row draws ONLY when its `bodyId` is in the `textured` branch — resolved AND its
 * surface texture resident; the no-double-draw invariant lives in `planetsPass.test.ts`); and ring
 * ratios as DATA (Saturn packs its `SCENE_RINGS` radii in planet-radius units, a ringless body
 * zeros; Minnaert limb darkening is the same data-gate).
 */

import { positionedBodiesOf } from '../../../../helpers/frame/positionedBodiesOf';
import { describe, it, expect, vi } from 'vitest';

import { texturedBodiesPass } from '../../../../../src/layers/body/spheres/passes/texturedBodiesPass';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { SCENE_RINGS } from '../../../../../src/data/bodies/sceneRings';
import { RENDER_ORIGIN_MPC } from '../../../../../src/data/renderOrigin';
import { LIMB_DARKENING_PARAMS } from '../../../../../src/layers/body/spheres/data/limbDarkeningParams';
import {
  NO_HORIZON_RECT,
  WHOLE_GLOBE_HORIZON_RECT,
} from '../../../../../src/data/gpu/horizonRects';
import { sunDirLocal } from '../../../../../src/utils/camera/bodyCompose/sunDirLocal';
import { bodySlabCamAltitudeSq } from '../../../../../src/layers/body/slabs/present/bodySlabCamAltitudeSq';
import { innerBoundRadiusM } from '../../../../../src/utils/occlusion/innerBoundRadiusM';
import { makeSlab } from '../../../../fixtures/makeSlab';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { SceneBodyId } from '../../../../../src/@types/scene/SceneBodyId';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { BodyRuntime } from '../../../../../src/layers/body/@types/BodyRuntime';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import { seededBodyStates } from '../../../../helpers/frame/seededBodyStates';
import { sceneBodyStates } from '../../../../../src/services/engine/frame/sceneBodyStates';
import type { PlanetBody } from '../../../../../src/@types/scene/PlanetBody';
import type { BodyState } from '../../../../../src/@types/scene/BodyState';
import type { BodyRelativePose } from '../../../../../src/@types/engine/camera/BodyRelativePose';
import type { TexturedBodyUniformValues } from '../../../../../src/layers/body/spheres/@types/TexturedBodyUniformValues';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

const MOCK_MVP = new Float64Array(16);
const MOCK_CAM_LOCAL: Vec3 = [0.1, 0.2, 0.3];
vi.mock('../../../../../src/utils/camera/bodyCompose/composeBodySlabMvp', () => ({
  composeBodySlabMvp: vi.fn<() => Float64Array>(() => MOCK_MVP),
}));
vi.mock('../../../../../src/utils/camera/bodyCompose/bodySlabCamLocal', () => ({
  bodySlabCamLocal: vi.fn<() => Vec3>(() => MOCK_CAM_LOCAL),
}));
import { composeBodySlabMvp } from '../../../../../src/utils/camera/bodyCompose/composeBodySlabMvp';
import { bodySlabCamLocal } from '../../../../../src/utils/camera/bodyCompose/bodySlabCamLocal';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { residentMapsRuntime } from '../../../../helpers/residentMapsRuntime';

type SeededPlanet = PlanetBody & Pick<BodyState, 'positionMpc' | 'orientation'>;
// Production reads the static scene tables, so `makeCtx` pins the snapshot to the fixture bodies.
vi.mock('../../../../../src/services/engine/frame/sceneBodyStates', () => ({
  sceneBodyStates: vi.fn(),
}));

// drawTexturedBody is its own function (tested with the renderer); here the stub's `draw` spy stands in for it.
vi.mock('../../../../../src/layers/body/spheres/render/draw/drawTexturedBody', () => ({
  drawTexturedBody: (
    pass: unknown,
    body: { draw: (...a: unknown[]) => void },
    ...rest: unknown[]
  ) => body.draw(pass, ...rest),
}));

const mvpMock = composeBodySlabMvp as unknown as ReturnType<typeof vi.fn>;
const camLocalMock = bodySlabCamLocal as unknown as ReturnType<typeof vi.fn>;

const IDENTITY_MAT3 = [1, 0, 0, 0, 1, 0, 0, 0, 1] as unknown as BodyState['orientation'];

/** A body sitting `radiusM·5` down +x — firmly resolved on the fixture viewport. */
function bodyAt(
  id: string,
  radiusM: number,
  reliefM: readonly [number, number] = [0, 0],
): SeededPlanet {
  const distanceM = radiusM * 5;
  return {
    id: asSceneBodyId(id),
    label: id,
    captionKind: 'planet',
    resolvePx: 3,
    surface: { datumRadiusM: radiusM, reliefM },
    albedo: [0.5, 0.5, 0.5],
    positionMpc: [distanceM * SCALE_UNITS.M_TO_MPC, 0, 0],
    orientation: IDENTITY_MAT3,
  };
}

/** Non-zero below-datum relief, so a datum-radius draw fails the radius checks. */
const MARS_RELIEF_M = [-2000, 27000] as const;

const STUB_POSE: BodyRelativePose = { eyeRelBodyM: [1, 2, 3], basisM: IDENTITY_MAT3 };

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  setIndexBuffer: vi.fn(),
  setBindGroup: vi.fn(),
  drawIndexed: vi.fn(),
} as unknown as GPURenderPassEncoder;

// 720-px viewport, 60° fovY, tangent-exact.
const FIXTURE_PX_PER_RAD = 720 / (2 * Math.tan(Math.PI / 3 / 2));

function makeCtx(planets: readonly SeededPlanet[]): FrameView {
  vi.mocked(sceneBodyStates).mockReturnValue(seededBodyStates(0, planets));
  return fake<FrameView>({
    snapshot: { meshBodies: [], sceneBodies: positionedBodiesOf(planets) },
    drawCamPos: [0, 0, 0],
    bodyPose: (() => STUB_POSE) as FrameView['bodyPose'],
    drawPxPerRad: FIXTURE_PX_PER_RAD,
  });
}

function makeBodyView(bodyId: SceneBodyId): SlabView {
  const f64Vp = Float64Array.from({ length: 16 }, (_, i) => i + 0.5);
  const f32Vp = new Float32Array(16);
  const slab: Slab = makeSlab({ vp: f64Vp, frame: { kind: 'body-m', hostId: bodyId } });
  return {
    slab,
    vp: f32Vp,
    camPos: [0, 0, 5],
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

function makeRendererSpy() {
  return {
    draw: vi.fn<
      (pass: GPURenderPassEncoder, id: string, uniforms: TexturedBodyUniformValues) => void
    >(),
  };
}

/** `surfaceIds` / `horizonIds`: the bodies whose `surface` / `horizon` slot is committed. */
function makeFixture(
  renderer: unknown,
  bodies: readonly SeededPlanet[],
  surfaceIds: readonly string[] = [],
  horizonIds: readonly string[] = [],
) {
  const state = fake<EngineState>({ gpu: {} });
  const textured = texturedBodiesPass({
    texturedBodyRenderer: renderer,
    ...residentMapsRuntime([
      ...surfaceIds.map((id) => `${id}:surface`),
      ...horizonIds.map((id) => `${id}:horizon`),
    ]),
  } as unknown as BodyRuntime);
  return { state, bodies, textured };
}

describe('texturedBodiesPass.enabled', () => {
  it('is false for a registry body that is NOT resident (it is flat, drawn by planetsPass)', () => {
    const { state, bodies, textured } = makeFixture(makeRendererSpy(), [bodyAt('mars', 3390000)]);
    expect(
      textured.enabled({
        state,
        ctx: makeCtx(bodies),
        view: makeBodyView(asSceneBodyId('mars')),
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('is true for a resident row, false for a different body`s row', () => {
    const { state, bodies, textured } = makeFixture(
      makeRendererSpy(),
      [bodyAt('mars', 3390000), bodyAt('jupiter', 69911000)],
      ['mars'],
    );
    const ctx = makeCtx(bodies);
    expect(
      textured.enabled({
        state,
        ctx,
        view: makeBodyView(asSceneBodyId('mars')),
        sampledDepth: null,
      }),
    ).toBe(true);
    expect(
      textured.enabled({
        state,
        ctx,
        view: makeBodyView(asSceneBodyId('jupiter')),
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('texturedBodiesPass.draw', () => {
  it('composes the MVP from view.slab.vp (never view.vp) and the pose off ctx.bodyPose', () => {
    mvpMock.mockClear();
    camLocalMock.mockClear();
    const mars = bodyAt('mars', 3390000, MARS_RELIEF_M);
    const renderer = makeRendererSpy();
    const { state, bodies, textured } = makeFixture(renderer, [mars], ['mars']);
    const ctx = makeCtx(bodies);
    const view = makeBodyView(asSceneBodyId('mars'));

    textured.draw({
      pass: PASS_STUB,
      view,
      ctx,
      state,
      renderers: { texturedBody: renderer } as never,
      sampled: {},
      sampledDepth: null,
    });

    expect(mvpMock).toHaveBeenCalledTimes(1);
    const call = mvpMock.mock.calls[0]!;
    expect(call[0]).toBe(view.slab.vp);
    expect(call[0]).not.toBe(view.vp);
    expect(call[1]).toBe(STUB_POSE.eyeRelBodyM);
    // The INNER bound, so the globe sits under every terrain tile.
    expect(call[2]).toBe(innerBoundRadiusM(mars.surface));

    expect(camLocalMock).toHaveBeenCalledTimes(1);
    expect(camLocalMock.mock.calls[0]![0]).toBe(STUB_POSE.eyeRelBodyM);
    // camPosLocal uses the SAME radius the mvp did (the Minnaert view-cosine
    // frame must match the frame the vertices were transformed into).
    expect(camLocalMock.mock.calls[0]![1]).toBe(innerBoundRadiusM(mars.surface));
  });

  it('draws only the row matching its own body, never a neighbour`s', () => {
    const mars = bodyAt('mars', 3390000);
    const jupiter = bodyAt('jupiter', 69911000);
    const renderer = makeRendererSpy();
    const { state, bodies, textured } = makeFixture(renderer, [mars, jupiter], ['mars', 'jupiter']);
    const ctx = makeCtx(bodies);

    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    expect(renderer.draw).toHaveBeenCalledTimes(1);
    expect(renderer.draw.mock.calls[0]![1]).toBe('mars');

    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('jupiter')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    expect(renderer.draw).toHaveBeenCalledTimes(2);
    expect(renderer.draw.mock.calls[1]![1]).toBe('jupiter');
  });

  it('hands drawTexturedBody the sun, Minnaert params, camera and depth pair', () => {
    const mars = bodyAt('mars', 3390000, MARS_RELIEF_M);
    const marsRadiusM = innerBoundRadiusM(mars.surface);
    const jupiter = bodyAt('jupiter', 69911000); // has a LIMB_DARKENING_PARAMS row
    const renderer = makeRendererSpy();
    const { state, bodies, textured } = makeFixture(renderer, [mars, jupiter], ['mars', 'jupiter']);
    const ctx = makeCtx(bodies);

    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('jupiter')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });

    const u0 = renderer.draw.mock.calls[0]![2];
    const expectedSun = sunDirLocal(mars.positionMpc, RENDER_ORIGIN_MPC, mars.orientation);
    expect(u0.sunDirLocal[0]).toBeCloseTo(expectedSun[0]);
    expect(u0.sunDirLocal[1]).toBeCloseTo(expectedSun[1]);
    expect(u0.sunDirLocal[2]).toBeCloseTo(expectedSun[2]);
    // Mars has no LIMB_DARKENING_PARAMS row => identity.
    expect(u0.limbStrength).toBe(0);
    expect(u0.limbExponent).toBe(1);

    const u1 = renderer.draw.mock.calls[1]![2];
    expect(u1.limbStrength).toBeCloseTo(LIMB_DARKENING_PARAMS.jupiter!.strength);
    expect(u1.limbExponent).toBeCloseTo(LIMB_DARKENING_PARAMS.jupiter!.exponent);

    // camPosLocal is mocked.
    expect(Array.from(u0.camPosLocal)).toEqual(MOCK_CAM_LOCAL);

    // The contact-range depth pair. Neither util is mocked, so these assert the
    // ARGUMENTS: the altitude term reads the pose's eyeRelBodyM at the body's
    // own radius, and the eye-relative vp is `view.slab.vp` (the f64 one,
    // `view.vp` is all zeros here) scaled by that radius, translation untouched.
    expect(u0.camAltitudeSq).toBe(bodySlabCamAltitudeSq(STUB_POSE.eyeRelBodyM, marsRadiusM));
    expect(u0.vpCamRelLocal[0]).toBe(Math.fround(0.5 * marsRadiusM));
    expect(u0.vpCamRelLocal[3]).toBe(Math.fround(3.5 * marsRadiusM));
    expect(Array.from(u0.vpCamRelLocal).slice(12)).toEqual([12.5, 13.5, 14.5, 15.5]);
  });

  it("'terrain-no-shadows' zeroes the horizon rect of a globe that has a horizon map", () => {
    const renderer = makeRendererSpy();
    const { bodies, textured } = makeFixture(
      renderer,
      [bodyAt('mars', 3390000)],
      ['mars'],
      ['mars'],
    );
    const ctx = makeCtx(bodies);
    const overlays: Record<string, boolean> = { 'terrain-no-shadows': false };
    const state = fake<EngineState>({
      gpu: {},
      settings: { surfaceTileDebug: { overlays } },
    });

    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    overlays['terrain-no-shadows'] = true;
    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });

    const rectOf = (call: number) => Array.from(renderer.draw.mock.calls[call]![2].horizonRect);
    expect(rectOf(0)).toEqual([...WHOLE_GLOBE_HORIZON_RECT]);
    expect(rectOf(1)).toEqual([...NO_HORIZON_RECT]);
  });

  it('packs Saturn`s SCENE_RINGS radii as ring ratios and zeros for a ringless body', () => {
    const saturn = bodyAt('saturn', 58232000);
    const mars = bodyAt('mars', 3390000);
    const renderer = makeRendererSpy();
    const { state, bodies, textured } = makeFixture(renderer, [saturn, mars], ['saturn', 'mars']);
    const ctx = makeCtx(bodies);

    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('saturn')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    textured.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        texturedBody: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });

    const ring = SCENE_RINGS.find((r) => r.bodyId === 'saturn')!;
    const saturnU = renderer.draw.mock.calls[0]![2];
    expect(saturnU.ringInnerRatio).toBeCloseTo(
      ring.innerRadiusKm / (saturn.surface.datumRadiusM * SCALE_UNITS.M_TO_KM),
    );
    expect(saturnU.ringOuterRatio).toBeCloseTo(
      ring.outerRadiusKm / (saturn.surface.datumRadiusM * SCALE_UNITS.M_TO_KM),
    );

    const marsU = renderer.draw.mock.calls[1]![2];
    expect(marsU.ringInnerRatio).toBe(0);
    expect(marsU.ringOuterRatio).toBe(0);
  });
});
