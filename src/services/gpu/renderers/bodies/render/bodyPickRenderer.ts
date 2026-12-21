/**
 * bodyPickRenderer: the r32uint pick provider for the NEAR0 foreground bodies (Earth, the planets,
 * the seeded scene stars). It owns no pass, texture or readback. Two geometries: one body sphere per
 * `drawBodyPickSphere`, and a sub-pixel point partition per `drawBodyPickPoints`.
 */

import type { BodyPickRenderer } from '../@types/BodyPickRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { meshBuffers } from '../../../resources/meshBuffers';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { bufferSlot } from '../../../resources/bufferSlot';
import { keyed } from '../../../resources/keyed';
import { scratchPool } from '../../../resources/scratchPool';
import { scratch } from '../../../resources/scratch';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../../data/bodies/sphereTessellation';
import { uvSphereMesh } from '../../../../../utils/math/uvSphereMesh';
import type { BodyPickPointCallRecord } from '../@types/BodyPickPointCallRecord';
import SPHERE_PICK from '../../../shaders/bodies/spherePick.wesl?static';
import STAR_POINT_PICK from '../../../shaders/bodies/starPointPick.wesl?static';
import { BODY_PICK_GLINT_STRIDE } from '../data/bodyPickGlintStride';
import { BODY_PICK_INITIAL_POINTS } from '../data/bodyPickInitialPoints';
import { BODY_PICK_MAX_SPHERE_DRAWS } from '../data/bodyPickMaxSphereDraws';
import { BODY_PICK_SLOT_STRIDE } from '../data/bodyPickSlotStride';
import { bodyPickGlintPipeline } from './pipelines/bodyPickGlintPipeline';
import { bodyPickPointPipeline } from './pipelines/bodyPickPointPipeline';
import { bodyPickSpherePipeline } from './pipelines/bodyPickSpherePipeline';

const SPHERE_LAYOUT = SPHERE_PICK.structs.SpherePickUniforms.uniform;
const CAMERA_LAYOUT = STAR_POINT_PICK.structs.CameraUniforms.uniform;

/** `reversedZ` is the NEAR0 slab's depth convention (`SLAB_REVERSED_Z`), shared by all three pipelines. */
export function createBodyPickRenderer(device: GPUDevice, reversedZ: boolean): BodyPickRenderer {
  const mesh = uvSphereMesh(BODY_SPHERE_SEGMENTS, BODY_SPHERE_RINGS);
  return createRenderer(
    device,
    rendererDef({
      label: 'bodyPick',
      specs: {
        sphere: bodyPickSpherePipeline({ reversedZ }),
        points: bodyPickPointPipeline({ reversedZ }),
        glints: bodyPickGlintPipeline({ reversedZ }),
      },
      resources: {
        sphereMesh: meshBuffers('body-pick-sphere', [mesh.positions], mesh.indices),
        sphereUniforms: uniformBuffer(
          'body-pick-sphere-uniform',
          BODY_PICK_MAX_SPHERE_DRAWS * BODY_PICK_SLOT_STRIDE,
        ),
        pointCalls: keyed(
          'body-pick-point-calls',
          (slot): BodyPickPointCallRecord => ({
            uniforms: uniformBuffer(`body-pick-point-uniform-${slot}`, BODY_PICK_SLOT_STRIDE),
            instances: bufferSlot(
              `body-pick-point-instances-${slot}`,
              GPUBufferUsage.VERTEX,
              BODY_PICK_INITIAL_POINTS * BODY_PICK_GLINT_STRIDE,
            ),
          }),
        ),
        staging: scratchPool('body-pick-staging'),
        sphereScratch: scratch('body-pick-sphere-scratch', { floats: SPHERE_LAYOUT.size / 4 }),
        cameraScratch: scratch('body-pick-camera-scratch', { floats: CAMERA_LAYOUT.size / 4 }),
        sphereCursor: scratch('body-pick-sphere-cursor', { floats: 1 }),
        pointCursor: scratch('body-pick-point-cursor', { floats: 1 }),
      },
    }),
  );
}
