/**
 * horizonShellPipelines — the horizon shell's pipeline as data.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import VERTEX from '../../../../services/gpu/shaders/horizonShell/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/horizonShell/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';

export const HORIZON_SHELL_UNIFORMS_LAYOUT = bindGroupLayoutSpec('horizonShell-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const horizonShellPipeline = specFamily(function horizonShellPipeline(
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: 'horizonShell-pipeline',
    layout: [HORIZON_SHELL_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Pure additive: the shell is emissive, light where the Fresnel rim is bright.
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
});
