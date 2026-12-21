import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodySpherePickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodySpherePickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import SPHERE_PICK from '../../../../shaders/bodies/spherePick.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { drawMesh } from '../../../../resources/drawMesh';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { resourcesFor } from '../../../../resources/resourcesFor';
import { BODY_PICK_SPHERE_LAYOUT } from '../layouts/bodyPickSphereLayout';

const LAYOUT = SPHERE_PICK.structs.SpherePickUniforms.uniform;

/**
 * Records one body sphere into an already-begun pick pass. `args.callKey` names this draw within
 * its submit: draws sharing a key would share a uniform block and all see the last write.
 */
export const drawBodyPickSphere: DrawFn<BodyPickDef, [args: BodySpherePickArgs]> = (
  pass,
  pick,
  args,
) => {
  const { device, pipelines, resources } = pick;
  const { uniforms } = resourcesFor(device, resources.sphereCalls, args.callKey);
  writeUniformBuffer(device, uniforms, LAYOUT, {
    mvp: args.mvp,
    camPosLocal: args.camPosLocal,
    packedId: args.packedId >>> 0,
  });

  pass.setPipeline(pipelines.sphere);
  pass.setBindGroup(
    0,
    bindGroup(device, BODY_PICK_SPHERE_LAYOUT, {
      uniforms: sizedBufferBinding(uniforms, LAYOUT.size),
    }),
  );
  drawMesh(pass, resources.sphereMesh);
};
