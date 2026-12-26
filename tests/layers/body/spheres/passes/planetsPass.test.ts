import { fake } from '../../../../helpers/fake';
/**
 * planetsPass — the seeded-planets `'body'`-slab content row. Pinned: (1) the f64 seam — MVP from
 * `view.slab.vp`, NOT the f32 `view.vp`, with the pose off `ctx.bodyPose(bodyId)`; (2) the partition
 * boundary — a row draws ONLY when its `bodyId` is in the `flat` branch, so `texturedBodiesPass` and
 * `planetsPass` never both draw a body (the z-fight `sceneBodyPartition` prevents); (3) the MVP /
 * `bodySlabCamLocal` pairing — the renderer ray-traces its silhouette from the packed camera, which
 * must be measured in the frame the MVP's model scale (`datumRadiusM`) defines.
 */

import { positionedBodiesOf } from '../../../../helpers/frame/positionedBodiesOf';
import { beforeEach, describe, it, expect, vi } from 'vitest';

import { planetsPass } from '../../../../../src/layers/body/spheres/passes/planetsPass';
import { texturedBodiesPass } from '../../../../../src/layers/body/spheres/passes/texturedBodiesPass';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { SCENE_PLANETS } from '../../../../../src/data/bodies/scenePlanets';
import { BODY_PICK_MIN_RADIUS_PX } from '../../../../../src/services/engine/helpers/minPickRadiusMpc';
import { RENDER_ORIGIN_MPC } from '../../../../../src/data/renderOrigin';
import { sunDirLocal } from '../../../../../src/utils/camera/bodyCompose/sunDirLocal';
import { makeSlab } from '../../../../fixtures/makeSlab';
import type { PlanetInstance } from '../../../../../src/layers/body/spheres/@types/PlanetInstance';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { SceneBodyId } from '../../../../../src/@types/scene/SceneBodyId';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { BodyRuntime } from '../../../../../src/layers/body/@types/BodyRuntime';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import { seededBodyStates } from '../../../../helpers/frame/seededBodyStates';
import { sceneBodyStates } from '../../../../../src/services/engine/frame/sceneBodyStates';
import type { PlanetRenderer } from '../../../../../src/layers/body/spheres/@types/PlanetRenderer';
import type { TexturedBodyRenderer } from '../../../../../src/layers/body/spheres/@types/TexturedBodyRenderer';
import type { PlanetBody } from '../../../../../src/@types/scene/PlanetBody';
import type { BodyState } from '../../../../../src/@types/scene/BodyState';
import type { BodyRelativePose } from '../../../../../src/@types/engine/camera/BodyRelativePose';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

// sunDirLocal runs for real so the packed sun direction reveals a drift in the rotate/pack.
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
import { bodyPickCodes } from '../../../../support/layerPickCodes';
import { residentMapsRuntime } from '../../../../helpers/residentMapsRuntime';

const { planetSpy, texturedSpy, pickSphereSpy } = vi.hoisted(() => ({
  planetSpy:
    vi.fn<(pass: GPURenderPassEncoder, bodyId: string, instance: PlanetInstance) => void>(),
  texturedSpy: vi.fn<(...args: unknown[]) => void>(),
  pickSphereSpy: vi.fn<(pass: GPURenderPassEncoder, args: unknown) => void>(),
}));
beforeEach(() => {
  planetSpy.mockClear();
  texturedSpy.mockClear();
  pickSphereSpy.mockClear();
});
vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyPickSphere', () => ({
  drawBodyPickSphere: (pass: unknown, _pick: unknown, args: unknown) =>
    (pickSphereSpy as (...a: unknown[]) => void)(pass, args),
}));

type SeededPlanet = PlanetBody & Pick<BodyState, 'positionMpc' | 'orientation'>;
// Production reads the static scene tables, so `makeCtx` pins the snapshot to the fixture bodies.
vi.mock('../../../../../src/services/engine/frame/sceneBodyStates', () => ({
  sceneBodyStates: vi.fn(),
}));

// The draw functions are their own files (tested with the renderers); here spies stand in.
vi.mock('../../../../../src/layers/body/spheres/render/draw/drawPlanet', () => ({
  drawPlanet: (pass: unknown, _planet: unknown, index: number, instance: unknown) =>
    (planetSpy as (...a: unknown[]) => void)(pass, SCENE_PLANETS[index]!.id, instance),
}));
vi.mock('../../../../../src/layers/body/spheres/render/draw/drawTexturedBody', () => ({
  drawTexturedBody: (pass: unknown, _body: unknown, ...rest: unknown[]) =>
    texturedSpy(pass, ...rest),
}));

const mvpMock = composeBodySlabMvp as unknown as ReturnType<typeof vi.fn>;
const camLocalMock = bodySlabCamLocal as unknown as ReturnType<typeof vi.fn>;

const IDENTITY_MAT3 = [1, 0, 0, 0, 1, 0, 0, 0, 1] as unknown as BodyState['orientation'];

/**
 * A body sitting `radiusM·5` down +x — firmly resolved (well past the 3 px
 * glint threshold) on the 720-tall/60° fixture viewport used throughout.
 */
function bodyAt(id: string, radiusM: number): SeededPlanet {
  const distanceM = radiusM * 5;
  return {
    id: asSceneBodyId(id),
    label: id,
    captionKind: 'planet',
    resolvePx: 3,
    surface: { datumRadiusM: radiusM, reliefM: [0, 0] },
    albedo: [0.5, 0.3, 0.2],
    positionMpc: [distanceM * SCALE_UNITS.M_TO_MPC, 0, 0],
    orientation: IDENTITY_MAT3,
  };
}

/** Deep sub-pixel from the fixture camera below — lands in the `glints` branch. */
function glintBodyAt(id: string, radiusM: number): SeededPlanet {
  return { ...bodyAt(id, radiusM), positionMpc: [radiusM * 1e7 * SCALE_UNITS.M_TO_MPC, 0, 0] };
}

const STUB_POSE: BodyRelativePose = { eyeRelBodyM: [1, 2, 3], basisM: IDENTITY_MAT3 };

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  setIndexBuffer: vi.fn(),
  setBindGroup: vi.fn(),
  drawIndexed: vi.fn(),
} as unknown as GPURenderPassEncoder;

/** A ctx comfortably inside the shared foreground gate, with a fixed pose for every body. */
function makeCtx(planets: readonly SeededPlanet[]): FrameView {
  vi.mocked(sceneBodyStates).mockReturnValue(seededBodyStates(0, planets));
  return fake<FrameView>({
    snapshot: { meshBodies: [], sceneBodies: positionedBodiesOf(planets) },
    drawCamPos: [0, 0, 0],
    bodyPose: (() => STUB_POSE) as FrameView['bodyPose'],
    canvasSize: { width: 1280, height: 720 },
    drawPxPerRad: 720 / (2 * Math.tan(Math.PI / 6)),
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

const PLANET_RENDERER = fake<PlanetRenderer>({});
const TEXTURED_RENDERER = fake<TexturedBodyRenderer>({});

/**
 * The partition fixture: `mercury` not resident (flat), `mars` resident (textured),
 * `moon` deep sub-pixel (glint); the runtime's two draw functions are spied.
 */
function makePartitionFixture() {
  const flat = bodyAt('mercury', 2440000);
  const textured = bodyAt('mars', 3390000);
  const glint = glintBodyAt('moon', 1737000);
  const runtime = fake<BodyRuntime>({
    pickCodes: bodyPickCodes(),
    planetRenderer: PLANET_RENDERER,
    texturedBodyRenderer: TEXTURED_RENDERER,
    ...residentMapsRuntime(['mars:surface']),
  });
  const state = fake<EngineState>({ gpu: {} });
  return {
    state,
    bodies: [flat, textured, glint],
    runtime,
    planets: planetsPass(runtime),
  };
}

describe('planetsPass.enabled', () => {
  it('is true for the flat-branch row, false for the textured and glint rows', () => {
    const { state, bodies, planets } = makePartitionFixture();
    const ctx = makeCtx(bodies);
    expect(
      planets.enabled({
        state,
        ctx,
        view: makeBodyView(asSceneBodyId('mercury')),
        sampledDepth: null,
      }),
    ).toBe(true);
    expect(
      planets.enabled({
        state,
        ctx,
        view: makeBodyView(asSceneBodyId('mars')),
        sampledDepth: null,
      }),
    ).toBe(false);
    expect(
      planets.enabled({
        state,
        ctx,
        view: makeBodyView(asSceneBodyId('moon')),
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('planetsPass.draw — one body per row (partition boundary)', () => {
  it('draws only the flat-branch body matching this row', () => {
    const { state, bodies, runtime, planets } = makePartitionFixture();
    const ctx = makeCtx(bodies);

    planets.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        planetRenderer: PLANET_RENDERER,
      } as never,
      sampled: {},
      sampledDepth: null,
    }); // textured row
    planets.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('moon')),
      ctx,
      state,
      renderers: {
        planetRenderer: PLANET_RENDERER,
      } as never,
      sampled: {},
      sampledDepth: null,
    }); // glint row
    expect(planetSpy).not.toHaveBeenCalled();

    planets.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mercury')),
      ctx,
      state,
      renderers: {
        planetRenderer: PLANET_RENDERER,
      } as never,
      sampled: {},
      sampledDepth: null,
    }); // flat row
    expect(planetSpy).toHaveBeenCalledTimes(1);
    expect(planetSpy.mock.calls[0]![1]).toBe('mercury'); // this row's bodyId
  });

  it('texturedBodiesPass and planetsPass never both draw the same body', () => {
    const { state, bodies, runtime, planets } = makePartitionFixture();
    const textured = texturedBodiesPass(runtime);
    const ctx = makeCtx(bodies);

    const drawnByPlanets = new Set<string>();
    const drawnByTextured = new Set<string>();
    for (const id of ['mercury', 'mars', 'moon']) {
      const view = makeBodyView(asSceneBodyId(id));

      const beforeP = planetSpy.mock.calls.length;
      planets.draw({
        pass: PASS_STUB,
        view,
        ctx,
        state,
        renderers: {
          planetRenderer: PLANET_RENDERER,
        } as never,
        sampled: {},
        sampledDepth: null,
      });
      if (planetSpy.mock.calls.length > beforeP) drawnByPlanets.add(id);

      const beforeT = texturedSpy.mock.calls.length;
      textured.draw({
        pass: PASS_STUB,
        view,
        ctx,
        state,
        renderers: { texturedBody: TEXTURED_RENDERER } as never,
        sampled: {},
        sampledDepth: null,
      });
      if (texturedSpy.mock.calls.length > beforeT) drawnByTextured.add(id);
    }

    expect(drawnByPlanets).toEqual(new Set(['mercury']));
    expect(drawnByTextured).toEqual(new Set(['mars']));
    for (const id of drawnByPlanets) expect(drawnByTextured.has(id)).toBe(false);
  });
});

describe('planetsPass.draw — the f64 seam and packed record layout', () => {
  it('composes the MVP from view.slab.vp (never view.vp) and the pose off ctx.bodyPose', () => {
    mvpMock.mockClear();
    camLocalMock.mockClear();
    const { state, bodies, runtime, planets } = makePartitionFixture();
    const ctx = makeCtx(bodies);
    const view = makeBodyView(asSceneBodyId('mercury'));
    const mercury = bodies[0]!;

    planets.draw({
      pass: PASS_STUB,
      view,
      ctx,
      state,
      renderers: {
        planetRenderer: PLANET_RENDERER,
      } as never,
      sampled: {},
      sampledDepth: null,
    });

    expect(mvpMock).toHaveBeenCalledTimes(1);
    const call = mvpMock.mock.calls[0]!;
    expect(call[0]).toBe(view.slab.vp);
    expect(call[0]).not.toBe(view.vp);
    // Second arg is the pose's eyeRelBodyM by reference: proof the layer read ctx.bodyPose.
    expect(call[1]).toBe(STUB_POSE.eyeRelBodyM);
    expect(call[2]).toBe(mercury.surface.datumRadiusM);

    expect(camLocalMock).toHaveBeenCalledTimes(1);
    expect(camLocalMock.mock.calls[0]![0]).toBe(STUB_POSE.eyeRelBodyM);
    expect(camLocalMock.mock.calls[0]![1]).toBe(mercury.surface.datumRadiusM);

    expect(planetSpy).toHaveBeenCalledTimes(1);
  });

  it('hands the renderer albedo, sunDirLocal and camPosLocal as named fields', () => {
    const { state, bodies, runtime, planets } = makePartitionFixture();
    const ctx = makeCtx(bodies);
    const mercury = bodies[0]!;

    planets.draw({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mercury')),
      ctx,
      state,
      renderers: {
        planetRenderer: PLANET_RENDERER,
      } as never,
      sampled: {},
      sampledDepth: null,
    });

    const [, bodyId, instance] = planetSpy.mock.calls[0]!;
    expect(bodyId).toBe('mercury');
    expect(instance.mvp).toHaveLength(16);
    expect(instance.albedo[0]).toBeCloseTo(mercury.albedo[0]);
    expect(instance.albedo[1]).toBeCloseTo(mercury.albedo[1]);
    expect(instance.albedo[2]).toBeCloseTo(mercury.albedo[2]);

    const expectedSun = sunDirLocal(mercury.positionMpc, RENDER_ORIGIN_MPC, mercury.orientation);
    expect(instance.sunDir[0]).toBeCloseTo(expectedSun[0]);
    expect(instance.sunDir[1]).toBeCloseTo(expectedSun[1]);
    expect(instance.sunDir[2]).toBeCloseTo(expectedSun[2]);

    // camPosLocal is mocked: pin the handed value to the mock's return.
    expect(instance.camPos).toEqual(MOCK_CAM_LOCAL);
  });
});

describe('planetsPass.pickEnabled (Bug A — textured-only row stays pickable)', () => {
  it('is true for the textured row even though enabled (flat-only) is false there', () => {
    const { state, bodies, planets } = makePartitionFixture();
    const ctx = makeCtx(bodies);
    const view = makeBodyView(asSceneBodyId('mars'));
    expect(planets.enabled({ state, ctx, view, sampledDepth: null })).toBe(false);
    expect(planets.pickEnabled!({ state, ctx, view, sampledDepth: null })).toBe(true);
  });

  it('is false for the glint row (neither flat nor textured)', () => {
    const { state, bodies, planets } = makePartitionFixture();
    const ctx = makeCtx(bodies);
    expect(
      planets.pickEnabled!({
        state,
        ctx,
        view: makeBodyView(asSceneBodyId('moon')),
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('planetsPass.drawPick', () => {
  it('stamps the flat and textured rows, never the glint row', () => {
    const flat = bodyAt('mercury', 2440000);
    const textured = bodyAt('mars', 3390000);
    const glint = glintBodyAt('moon', 1737000);
    const state = fake<EngineState>({ gpu: { bodyPickRenderer: {} } });
    const bodies = [flat, textured, glint];
    const planets = planetsPass(
      fake<BodyRuntime>({
        pickCodes: bodyPickCodes(),
        planetRenderer: PLANET_RENDERER,
        ...residentMapsRuntime(['mars:surface']),
      }),
    );
    const ctx = makeCtx(bodies);

    planets.drawPick!({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mercury')),
      ctx,
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    }); // flat
    planets.drawPick!({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mars')),
      ctx,
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    }); // textured
    planets.drawPick!({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('moon')),
      ctx,
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    }); // glint
    expect(pickSphereSpy).toHaveBeenCalledTimes(2);
  });

  it('floors the pick-pass sphere radius to the shared min footprint for a small resolved body', () => {
    // A resolved-but-small planet can be only a handful of pixels across — too
    // small to click. The pick-pass radius must inflate to the shared floor
    // (BODY_PICK_MIN_RADIUS_PX / pxPerRad · distance), NOT stay the true
    // radius, while the VISUAL draw keeps the true radius.
    mvpMock.mockClear();
    const radiusM = 2440000; // Mercury-sized
    const dM = 1e12; // far enough that the true radius floors well under BODY_PICK_MIN_RADIUS_PX
    const pxPerRad = 720 / (2 * Math.tan(Math.PI / 6));
    const pose: BodyRelativePose = { eyeRelBodyM: [dM, 0, 0], basisM: IDENTITY_MAT3 };
    const planets = planetsPass(
      fake<BodyRuntime>({
        pickCodes: bodyPickCodes(),
        planetRenderer: PLANET_RENDERER,
        ...residentMapsRuntime(),
      }),
    );
    const state = fake<EngineState>({ gpu: { bodyPickRenderer: {} } });
    const bodies: SeededPlanet[] = [{ ...bodyAt('mercury', radiusM), positionMpc: [0, 0, 0] }];
    const ctx = {
      ...makeCtx(bodies),
      bodyPose: (() => pose) as FrameView['bodyPose'],
      drawPxPerRad: pxPerRad,
    };

    planets.drawPick!({
      pass: PASS_STUB,
      view: makeBodyView(asSceneBodyId('mercury')),
      ctx,
      state,
      renderers: {
        picks: state.gpu.bodyPickRenderer,
      } as never,
    });

    expect(mvpMock).toHaveBeenCalledTimes(1);
    const radiusArg = mvpMock.mock.calls[0]![2] as number;
    const expectedFloor = (BODY_PICK_MIN_RADIUS_PX / pxPerRad) * dM;
    expect(radiusArg).toBeCloseTo(expectedFloor, 0);
    expect(radiusArg).toBeGreaterThan(radiusM); // the floor is genuinely active here
  });
});
