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
import { vertexBuffer } from '../../../resources/vertexBuffer';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../../data/bodies/sphereTessellation';
import { uvSphereMesh } from '../../../../../utils/math/uvSphereMesh';
import { BODY_PICK_GLINT_STRIDE } from '../data/bodyPickGlintStride';
import { BODY_PICK_MAX_POINT_CALLS } from '../data/bodyPickMaxPointCalls';
import { BODY_PICK_MAX_POINTS } from '../data/bodyPickMaxPoints';
import { BODY_PICK_MAX_SPHERE_DRAWS } from '../data/bodyPickMaxSphereDraws';
import { BODY_PICK_SLOT_STRIDE } from '../data/bodyPickSlotStride';
import { bodyPickGlintPipeline } from './pipelines/bodyPickGlintPipeline';
import { bodyPickPointPipeline } from './pipelines/bodyPickPointPipeline';
import { bodyPickSpherePipeline } from './pipelines/bodyPickSpherePipeline';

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
        pointUniforms: uniformBuffer(
          'body-pick-point-uniform',
          BODY_PICK_MAX_POINT_CALLS * BODY_PICK_SLOT_STRIDE,
        ),
        pointInstances: vertexBuffer(
          'body-pick-point-instances',
          BODY_PICK_MAX_POINT_CALLS * BODY_PICK_MAX_POINTS * BODY_PICK_GLINT_STRIDE,
        ),
      },
    }),
  );
}
