import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

// Shared by the scene-star and glint pipelines, so one bind group binds to either.
export const BODY_PICK_POINT_LAYOUT = bindGroupLayoutSpec('body-pick-point-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX,
    buffer: {
      type: 'uniform',
      hasDynamicOffset: true,
      minBindingSize: STAR_POINT_PICK.structs.CameraUniforms.uniform.size,
    },
  },
]);
