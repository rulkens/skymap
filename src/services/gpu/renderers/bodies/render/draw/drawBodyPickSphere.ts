import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodySpherePickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodySpherePickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import SPHERE_PICK from '../../../../shaders/bodies/spherePick.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { drawMesh } from '../../../../resources/drawMesh';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { BODY_PICK_MAX_SPHERE_DRAWS } from '../../data/bodyPickMaxSphereDraws';
import { BODY_PICK_SLOT_STRIDE } from '../../data/bodyPickSlotStride';
import { BODY_PICK_SPHERE_LAYOUT } from '../layouts/bodyPickSphereLayout';

const LAYOUT = SPHERE_PICK.structs.SpherePickUniforms.uniform;

/**
 * Record ONE body sphere into an already-begun pick pass. Each call takes the next uniform slot of
 * the submit (`beginBodyPickSubmit` resets them); a call past the slot count is dropped.
 */
export const drawBodyPickSphere: DrawFn<BodyPickDef, [args: BodySpherePickArgs]> = (
  pass,
  pick,
  args,
) => {
  const { device, pipelines, resources } = pick;
  const slot = resources.sphereCursor[0]!;
  if (slot >= BODY_PICK_MAX_SPHERE_DRAWS) return;

  writeUniforms(LAYOUT, resources.sphereScratch, {
    mvp: args.mvp,
    camPosLocal: args.camPosLocal,
    packedId: args.packedId >>> 0,
  });
  const offset = slot * BODY_PICK_SLOT_STRIDE;
  device.queue.writeBuffer(resources.sphereUniforms, offset, resources.sphereScratch);

  pass.setPipeline(pipelines.sphere);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      BODY_PICK_SPHERE_LAYOUT,
      sizedBufferBinding(resources.sphereUniforms, LAYOUT.size),
    ),
    [offset],
  );
  drawMesh(pass, resources.sphereMesh);
  resources.sphereCursor[0] = slot + 1;
};
