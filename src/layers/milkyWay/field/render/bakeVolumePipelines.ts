/** The one-shot bake kernel as data; the label and shader vary per baked volume. */
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

import dustNoiseBakeWgsl from '../../../../services/gpu/shaders/milkyWay/field/dustNoiseBake.wesl?static';
import warpNoiseBakeWgsl from '../../../../services/gpu/shaders/milkyWay/field/warpNoiseBake.wesl?static';
import starGrainBakeWgsl from '../../../../services/gpu/shaders/milkyWay/field/starGrainBake.wesl?static';

export const DUST_NOISE_BAKE: ShaderSource = {
  label: 'galaxy:dustNoiseBake',
  code: dustNoiseBakeWgsl,
};
export const WARP_NOISE_BAKE: ShaderSource = {
  label: 'galaxy:warpNoiseBake',
  code: warpNoiseBakeWgsl,
};
export const STAR_GRAIN_BAKE: ShaderSource = {
  label: 'galaxy:starGrainBake',
  code: starGrainBakeWgsl,
};

/** All three bake shaders write one rgba8unorm 3D volume at binding 0. */
export const BAKE_VOLUME_LAYOUT = bindGroupLayoutSpec('bake-volume-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: 'rgba8unorm', viewDimension: '3d' },
  },
]);

export function bakeVolumePipeline(label: string, shader: ShaderSource): ComputePipelineSpec {
  return {
    label: `${label}BakePipe`,
    layout: [BAKE_VOLUME_LAYOUT],
    compute: { module: shader, entryPoint: 'cs' },
  };
}
