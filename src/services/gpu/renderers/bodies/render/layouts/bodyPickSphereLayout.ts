import SPHERE_PICK from '../../../../shaders/bodies/spherePick.wesl?static';
import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

export const BODY_PICK_SPHERE_LAYOUT = bindGroupLayoutSpec('body-pick-sphere-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: {
      type: 'uniform',
      hasDynamicOffset: true,
      minBindingSize: SPHERE_PICK.structs.SpherePickUniforms.uniform.size,
    },
  },
]);
