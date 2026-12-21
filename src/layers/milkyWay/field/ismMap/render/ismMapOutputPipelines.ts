/** The ISM-map output's passes as data: dust blur, cartesian re-bake and the present overlay. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';

import ismMapPresentWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapPresent.wesl?static';
import ismMapDustBlurWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustBlur.wesl?static';
import ismMapCartesianBakeWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapCartesianBake.wesl?static';

const DUST_BLUR: ShaderSource = { label: 'galaxy:ismMapDustBlur', code: ismMapDustBlurWgsl };
const CARTESIAN_BAKE: ShaderSource = {
  label: 'galaxy:ismMapCartesianBake',
  code: ismMapCartesianBakeWgsl,
};
const PRESENT: ShaderSource = { label: 'galaxy:ismMapPresent', code: ismMapPresentWgsl };

export const DUST_BLUR_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustBlurPipe',
  layout: 'auto',
  compute: { module: DUST_BLUR, entryPoint: 'cs' },
};
export const CARTESIAN_BAKE_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapCartesianBakePipe',
  layout: 'auto',
  compute: { module: CARTESIAN_BAKE, entryPoint: 'cs' },
};

export function ismMapPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:ismMapPresentPipe',
    layout: 'auto',
    vertex: { module: PRESENT, entryPoint: 'vs' },
    // Additive, not a bare overwrite: this pass draws straight into the scene
    // pass's `sceneTex`, which already carries any background extras' sprite
    // glow by the time this draw runs — a replace blend would erase them under
    // the diagnostic. Against a freshly-cleared target the two are identical,
    // so this is a strict fix, not a behaviour trade.
    fragment: {
      module: PRESENT,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
