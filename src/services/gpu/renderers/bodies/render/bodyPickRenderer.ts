/**
 * bodyPickRenderer: the r32uint pick provider for the NEAR0 foreground bodies (Earth, the planets,
 * the seeded scene stars). It owns no pass, texture or readback. Two geometries: one body sphere per
 * `drawBodyPickSphere`, and a sub-pixel point partition per `drawBodyPickPoints`.
 */

import { vertexBuffer } from '../../../resources/vertexBuffer';
import type { BodyPickRenderer } from '../@types/BodyPickRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { meshBuffers } from '../../../resources/meshBuffers';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { keyed } from '../../../resources/keyed';
import { scratchPool } from '../../../resources/scratchPool';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../../data/bodies/sphereTessellation';
import { uvSphereMesh } from '../../../../../utils/math/uvSphereMesh';
import type { BodyPickSphereCallRecord } from '../@types/BodyPickSphereCallRecord';
import type { BodyPickPointCallRecord } from '../@types/BodyPickPointCallRecord';
import { BODY_PICK_GLINT_STRIDE } from '../data/bodyPickGlintStride.constants';
import { BODY_PICK_INITIAL_POINTS } from '../data/bodyPickInitialPoints.constants';
import { BODY_PICK_SLOT_STRIDE } from '../data/bodyPickSlotStride.constants';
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
      pipelines: {
        sphere: bodyPickSpherePipeline({ reversedZ }),
        points: bodyPickPointPipeline({ reversedZ }),
        glints: bodyPickGlintPipeline({ reversedZ }),
      },
      resources: {
        sphereMesh: meshBuffers({ positions: mesh.positions, indices: mesh.indices }),
        sphereCalls: keyed(
          (key): BodyPickSphereCallRecord => ({
            uniforms: uniformBuffer(BODY_PICK_SLOT_STRIDE),
          }),
        ),
        pointCalls: keyed(
          (slot): BodyPickPointCallRecord => ({
            uniforms: uniformBuffer(BODY_PICK_SLOT_STRIDE),
            instances: vertexBuffer({
              resizable: true,
              initialBytes: BODY_PICK_INITIAL_POINTS * BODY_PICK_GLINT_STRIDE,
            }),
          }),
        ),
        staging: scratchPool(),
      },
    }),
  );
}
