import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { BodySpherePickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodySpherePickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import SPHERE_PICK from '../../../../shaders/bodies/spherePick.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { drawMesh } from '../../../../resources/drawMesh';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { BODY_PICK_MAX_SPHERE_DRAWS } from '../../data/bodyPickMaxSphereDraws';
import { BODY_PICK_SLOT_STRIDE } from '../../data/bodyPickSlotStride';
import { bodyPickCursors } from '../../utils/bodyPickCursors';
import { BODY_PICK_SPHERE_LAYOUT } from '../layouts/bodyPickSphereLayout';

const LAYOUT = SPHERE_PICK.structs.SpherePickUniforms.uniform;
// Written and uploaded within one call, so one scratch serves every instance.
const SCRATCH = new Float32Array(LAYOUT.size / 4);

/**
 * Record ONE body sphere into an already-begun pick pass. Each call takes the next uniform slot of
 * the submit (`beginBodyPickSubmit` resets them); a call past the slot count is dropped.
 */
export function drawBodyPickSphere(
  pass: GPURenderPassEncoder,
  pick: Ready<BodyPickDef>,
  args: BodySpherePickArgs,
): void {
  const { device, pipelines, resources } = pick;
  const cursors = bodyPickCursors.get(resources.sphereUniforms) ?? { sphere: 0, point: 0 };
  bodyPickCursors.set(resources.sphereUniforms, cursors);
  if (cursors.sphere >= BODY_PICK_MAX_SPHERE_DRAWS) return;

  writeUniforms(LAYOUT, SCRATCH, {
    mvp: args.mvp,
    camPosLocal: args.camPosLocal,
    packedId: args.packedId >>> 0,
  });
  const offset = cursors.sphere * BODY_PICK_SLOT_STRIDE;
  device.queue.writeBuffer(resources.sphereUniforms, offset, SCRATCH);

  pass.setPipeline(pipelines.sphere);
  pass.setBindGroup(
    0,
    cachedBindGroup(resources.sphereUniforms, () =>
      device.createBindGroup({
        label: 'body-pick-sphere-bg',
        layout: bindGroupLayout(device, BODY_PICK_SPHERE_LAYOUT),
        entries: [
          { binding: 0, resource: { buffer: resources.sphereUniforms, size: LAYOUT.size } },
        ],
      }),
    ),
    [offset],
  );
  drawMesh(pass, resources.sphereMesh);
  cursors.sphere += 1;
}
