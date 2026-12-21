/**
 * horizonShellPipelines — the horizon shell's pipeline as data.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import vsCode from '../../../../services/gpu/shaders/horizonShell/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/horizonShell/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'horizonShell.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'horizonShell.fragment', code: fsCode };

export const HORIZON_SHELL_UNIFORMS_LAYOUT = bindGroupLayoutSpec('horizonShell-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export function horizonShellPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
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
}
