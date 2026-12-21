/** The four GPU placement kernels as data; each has one module and one `cs` entry point. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

import placeArmCloudWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmCloud.wesl?static';
import placeArmSpurCloudWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmSpurCloud.wesl?static';
import placeDigVeilWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeDigVeil.wesl?static';
import placeDustWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeDust.wesl?static';

function placePipeline(name: string, code: string): ComputePipelineSpec {
  const shader: ShaderSource = { label: `galaxy:${name}`, code };
  return {
    label: `galaxy:${name}Pipe`,
    layout: 'auto',
    compute: { module: shader, entryPoint: 'cs' },
  };
}

export const PLACE_ARM_CLOUD_PIPELINE = placePipeline('placeArmCloud', placeArmCloudWgsl);
export const PLACE_ARM_SPUR_CLOUD_PIPELINE = placePipeline(
  'placeArmSpurCloud',
  placeArmSpurCloudWgsl,
);
export const PLACE_DIG_VEIL_PIPELINE = placePipeline('placeDigVeil', placeDigVeilWgsl);
export const PLACE_DUST_PIPELINE = placePipeline('placeDust', placeDustWgsl);
