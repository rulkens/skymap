import { fake } from '../../../../helpers/fake';
/**
 * A mesh body is DRAWN through its host's metre-unit body row while the things that point at
 * it (the NEAR0 selection ring, the caption) project through the NEAR0 slab in heliocentric
 * Mpc. The three must land on one pixel wherever the ring draws, the ring's centre must stay
 * inside the NEAR0 frustum, and it must stand down once the body overflows the screen, as it
 * does at its own two-radii standoff. Built from the real seams, so a change that moves one
 * path and not the other fails here.
 */

import { createMeshShadowLedger } from '../../../../../src/utils/meshBodies/createMeshShadowLedger';
import { fakeMeshBodyRenderer } from '../../../../helpers/gpu/fakeMeshBodyRenderer';
import { positionedBodiesOf } from '../../../../helpers/frame/positionedBodiesOf';
import { describe, it, expect, vi } from 'vitest';
import { missionMeshesPass } from '../../../../../src/layers/missions/craft/passes/missionMeshesPass';
import { near0SelectionRingPass } from '../../../../../src/services/engine/frame/passes/near0SelectionRingPass';
import { deriveBodyStates } from '../../../../../src/services/engine/frame/deriveBodyStates';
import { deriveSlabs, slabViewOf, NEAR0 } from '../../../../../src/services/engine/frame/slabs';
import { createOrbitCamera } from '../../../../../src/utils/camera/orbitCamera/createOrbitCamera';
import { computeViewProj } from '../../../../../src/utils/camera/projection/computeViewProj';
import { imagePlaneBasis } from '../../../../../src/utils/camera/orbitPose/imagePlaneBasis';
import { frameUp } from '../../../../../src/utils/camera/orbitPose/frameUp';
import { normalize3 } from '../../../../../packages/shared/src/utils/math/normalize3';
import { mat3FromColumns } from '../../../../../src/utils/math/mat3FromColumns';
import { bodyRelativePose } from '../../../../../src/services/engine/camera/bodyFrame/bodyRelativePose';
import { bodyStateInHostFrame } from '../../../../../src/utils/scene/bodyStateInHostFrame';
import { bodyLayerSlabRow } from '../../../../../src/layers/body/slabs/present/bodyLayerSlabRow';
import { outputProjectionOf } from '../../../../../src/utils/labels/outputProjectionOf';
import { projectLabel } from '../../../../../src/utils/labels/projectLabel';
import type { ProjectedLabel } from '../../../../../src/@types/rendering/ProjectedLabel';
import { VIEW_RIGS } from '../../../../../src/data/rendering/viewRigs';
import { SCENE_MESH_BODIES } from '../../../../../src/data/bodies/sceneMeshBodies';
import { SCENE_BODIES } from '../../../../../src/data/bodies/sceneBodies';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { CONST_J2000 } from '../../../../../src/data/time/constJ2000';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { BodyPoseProvider } from '../../../../../src/@types/engine/camera/BodyPoseProvider';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { symmetricFrustum } from '../../../../../src/utils/camera/frustum/symmetricFrustum';
import { bodyDriverGeometry } from '../../../../../src/utils/scene/bodyDriverGeometry';
import { footprintRadiusMpc } from '../../../../../src/utils/selection/footprintRadiusMpc';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';
import { missionsPickCode } from '../../../../support/layerPickCodes';
import { installAppSelectionKinds } from '../../../../support/installAppSelectionKinds';
import type { SelectionRingRenderer } from '../../../../../src/services/gpu/renderers/selectionRing/@types/SelectionRingRenderer';
import type { SelectionRowBase } from '../../../../../src/@types/engine/selection/SelectionRowBase';

const ringDraw = vi.hoisted(() => vi.fn());

vi.mock(
  '../../../../../src/services/gpu/renderers/selectionRing/render/draw/drawSelectionRing',
  () => ({ drawSelectionRing: ringDraw }),
);

const meshDraw = vi.hoisted(() => vi.fn());

vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawMeshBody', () => ({
  // Record the draw as (pass, id, mvp): the ring's alignment is read off the matrix.
  drawMeshBody: (pass: unknown, _meshes: unknown, id: string, uniforms: { mvp: Float32Array }) =>
    meshDraw(pass, id, uniforms.mvp),
}));

installAppSelectionKinds();

const VIEWPORT: Vec2 = [1000, 1000];
const SIM_DAYS = CONST_J2000 + 10.25;

function clipOf(m: Float32Array, p: Readonly<Vec3>): [number, number, number, number] {
  return [0, 1, 2, 3].map(
    (r) => m[r]! * p[0] + m[4 + r]! * p[1] + m[8 + r]! * p[2] + m[12 + r]!,
  ) as [number, number, number, number];
}

/**
 * The camera parked `radiiFromCentre` body radii out, looking at it, with
 * Earth's body row present. Two poses matter: the body's own standoff
 * (`standoffRadii` = 2), where the subject overflows the viewport, and
 * `RING_VISIBLE_RADII`, where it does not. Returns what each pass handed its
 * renderer — `ringCall` undefined when the ring pass drew nothing.
 */
function drawAt(bodyId: string, radiiFromCentre: number) {
  const states = deriveBodyStates(SIM_DAYS);
  const body = SCENE_MESH_BODIES.find((b) => b.id === bodyId)!;
  const bodyState = states.get(asSceneBodyId(bodyId))!;
  const earth = SCENE_BODIES.find((b) => b.id === 'earth')!;
  const earthState = states.get(asSceneBodyId('earth'))!;

  const cam = createOrbitCamera({
    target: [bodyState.positionMpc[0], bodyState.positionMpc[1], bodyState.positionMpc[2]],
    yaw: 0.7,
    pitch: 0.2,
    distance: radiiFromCentre * body.boundingRadiusM * SCALE_UNITS.M_TO_MPC,
    fovYRad: 1,
    aspect: 1,
    near: 0.1,
    far: 10000,
  });
  const camForward = normalize3([
    cam.target[0] - cam.position[0],
    cam.target[1] - cam.position[1],
    cam.target[2] - cam.position[2],
  ]);
  const { right, up } = imagePlaneBasis(camForward, cam.roll ?? 0, frameUp(cam.upBasis));
  const camBasisWorld = mat3FromColumns(right, up, camForward);
  const bodyPose: BodyPoseProvider = (id) => {
    const s = states.get(id);
    return s === undefined
      ? null
      : bodyRelativePose({ camPosMpc: cam.position, camBasisWorld, bodyState: s });
  };

  const slabs = deriveSlabs({
    cam,
    frustum: symmetricFrustum(cam.fovYRad, cam.aspect),
    cosmoVp: computeViewProj(cam, symmetricFrustum(cam.fovYRad, cam.aspect)),
    altitudeMpc: (radiiFromCentre - 1) * body.boundingRadiusM * SCALE_UNITS.M_TO_MPC,
    pose: bodyPose,
    visibleRows: [earth].map(bodyLayerSlabRow),
    viewportPx: VIEWPORT,
    starSphereRangeM: null,
    attachedBodiesByHostId: new Map([
      [
        'earth',
        SCENE_MESH_BODIES.map((m) => ({
          posM: bodyStateInHostFrame(states.get(m.id)!, earthState).posM,
          radiusM: m.boundingRadiusM,
        })),
      ],
    ]),
  });
  const ctx = fake<FrameView>({
    snapshot: {
      bodyStates: deriveBodyStates(SIM_DAYS),
      meshBodies: SCENE_MESH_BODIES,
      sceneBodies: positionedBodiesOf(SCENE_MESH_BODIES, states),
      simDays: SIM_DAYS,
      // No body row has drawn into `foreground:0` in this fixture, so the
      // ring takes its un-occluded pipeline — the axis these cases are about.
      renderedTargets: new Set<string>(),
    },
    slabs,
    bodyPose,
    cam,
    frustum: symmetricFrustum(cam.fovYRad, cam.aspect),
    canvasSize: { width: VIEWPORT[0], height: VIEWPORT[1] },
    drawCamPos: [cam.position[0], cam.position[1], cam.position[2]] as Vec3,
    drawPxPerRad: VIEWPORT[1] / (2 * Math.tan(cam.fovYRad / 2)),
  });

  const row = {
    type: 'craft',
    id: bodyId,
    label: body.label,
    positionMpc: [bodyState.positionMpc[0], bodyState.positionMpc[1], bodyState.positionMpc[2]],
    radiusMpc: footprintRadiusMpc(bodyDriverGeometry(bodyId)),
    driver: bodyDriverGeometry(bodyId),
  } as SelectionRowBase;
  meshDraw.mockClear();
  ringDraw.mockClear();
  const state = fake<EngineState>({
    gpu: {
      meshBodyRenderer: fakeMeshBodyRenderer(),
      selectionRingRenderer: fake<SelectionRingRenderer>({ label: 'selectionRingRenderer' }),
    },
    selectionRows: { select: row, focus: row, hover: null },
    settings: { galaxyCatalogs: { sizePx: 2 }, debug: { meshAmbient: 0 } },
    meshShadows: createMeshShadowLedger(),
  });

  const hostRow = slabs.findIndex((s) => s.frame.kind === 'body-m' && s.frame.hostId === 'earth');
  missionMeshesPass({ pickCode: missionsPickCode() }).draw({
    pass: {} as never,
    view: slabViewOf(ctx, hostRow),
    ctx,
    state,
    renderers: { meshes: state.gpu.meshBodyRenderer! as never },
    sampled: {},
    sampledDepth: null,
  });
  near0SelectionRingPass.draw({
    pass: {} as never,
    view: slabViewOf(ctx, NEAR0),
    ctx,
    state,
    renderers: {
      selectionRingRenderer: state.gpu.selectionRingRenderer! as never,
    },
    sampled: {},
    sampledDepth: null,
  });

  const meshCall = meshDraw.mock.calls.find((c) => c[1] === bodyId)!;
  const ringCall = ringDraw.mock.calls[0];

  // The caption's own seam: the craft's anchor (its body state) through the label projection
  // `projectRecords` and the label shader read.
  const projection = outputProjectionOf(ctx, VIEW_RIGS.mono);
  const m = projection.viewFromWorld;
  const d = [0, 1, 2].map((k) => bodyState.positionMpc[k]! - ctx.drawCamPos[k]!);
  const v = [0, 1, 2].map((r) => m[r]! * d[0]! + m[3 + r]! * d[1]! + m[6 + r]! * d[2]!) as Vec3;
  const projected: ProjectedLabel = { px: [0, 0], up: [0, 0], pxPerRad: 0, visible: false };
  projectLabel(v, projection, projected);

  return {
    meshClip: clipOf((meshCall[2] as Float32Array).subarray(0, 16), [0, 0, 0]),
    ringCall: ringCall as [
      unknown,
      unknown,
      Float32Array,
      unknown,
      unknown,
      { worldPos: Vec3; alpha: number },
    ],
    captionClip: captionClipOf(projected.px),
  };
}

/** A projected px as the w = 1 clip point `offsetPx` compares. */
function captionClipOf(px: readonly number[]): number[] {
  return [(px[0]! / VIEWPORT[0]) * 2 - 1, 1 - (px[1]! / VIEWPORT[1]) * 2, 0, 1];
}

function offsetPx(a: readonly number[], b: readonly number[]): number {
  return Math.hypot(
    ((a[0]! / a[3]! - b[0]! / b[3]!) * VIEWPORT[0]) / 2,
    ((a[1]! / a[3]! - b[1]! / b[3]!) * VIEWPORT[1]) / 2,
  );
}

/**
 * Far enough out that the ring draws at full strength (`overflowFade`). The
 * near pin itself is `pinInsideNearPlane.test.ts`'s: NEAR0's
 * ~0.5 m floor sits inside every distance a ring is visible from.
 */
const RING_VISIBLE_RADII = 10;

describe('near0SelectionRingPass over a mesh body', () => {
  for (const id of ['petunias', 'whale']) {
    // The ring and the caption reach the screen through the NEAR0 slab in
    // heliocentric Mpc; the mesh reaches it through its host's metre-unit body
    // row. Both must land on the same pixel — at 1 AU an f64 ulp is 25 µm, so
    // any real divergence here is a broken seam, not rounding.
    it(`centres the ${id}'s ring and caption on the pixel the mesh draws its origin at`, () => {
      const { meshClip, ringCall, captionClip } = drawAt(id, RING_VISIBLE_RADII);
      expect(offsetPx(clipOf(ringCall[2], ringCall[5].worldPos), meshClip)).toBeLessThan(1);
      expect(offsetPx(captionClip, meshClip)).toBeLessThan(1);
    });

    // One clip z/w serves the whole quad, so a centre outside either NEAR0
    // plane would discard the ring entirely.
    it(`keeps the ${id}'s ring centre inside the NEAR0 frustum`, () => {
      const { ringCall } = drawAt(id, RING_VISIBLE_RADII);
      const ringClip = clipOf(ringCall[2], ringCall[5].worldPos);
      expect(ringClip[2]).toBeGreaterThanOrEqual(0);
      expect(ringClip[2]).toBeLessThanOrEqual(ringClip[3]);
    });

    // At the standoff the body's apparent diameter is 915 px on a 1000 px
    // viewport, so the 1.5× ring is a stray arc crossing two screen edges
    // rather than a halo. The pass drops it entirely instead of uploading
    // uniforms for a fully transparent draw.
    it(`draws no ring at the ${id}'s own standoff, where the body overflows the screen`, () => {
      const body = SCENE_MESH_BODIES.find((b) => b.id === id)!;
      expect(drawAt(id, body.standoffRadii).ringCall).toBeUndefined();
      expect(drawAt(id, RING_VISIBLE_RADII).ringCall[5].alpha).toBe(1);
    });
  }
});
