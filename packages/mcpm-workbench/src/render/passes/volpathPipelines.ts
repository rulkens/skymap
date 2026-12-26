/**
 * volpathPipelines — the path-trace compute and resolve blit as data. The divisor>1 upsample
 * is the shared traceUpsamplePipeline. The trace grid binds read-only, not via io.wesl's
 * read_write, so the sim's COMPUTE layouts do not apply.
 */
import type { ComputePipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutOf } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import volpathWgsl from '../../../../../src/services/gpu/shaders/mcpm/volpath.wesl?static';
import vertexWgsl from '../../../../../src/services/gpu/shaders/mcpm/vertex.wesl?static';
import volpathBlitWgsl from '../../../../../src/services/gpu/shaders/mcpm/volpathBlit.wesl?static';

// Read from the raw module: the pipeline's copy is specialised to the grid element, which
// changes no binding.
export const VOLPATH_FRAME_LAYOUT = bindGroupLayoutOf(volpathWgsl, 0);
export const VOLPATH_SCENE_LAYOUT = bindGroupLayoutOf(volpathWgsl, 1);
export const VOLPATH_BLIT_LAYOUT = bindGroupLayoutOf(volpathBlitWgsl, 0);

/** `module` is volpath.wesl specialised to the grid element, so it is per pass, not static. */
export function volpathTracePipeline(module: ShaderSource): ComputePipelineSpec {
  return {
    label: 'mcpm-volpath',
    layout: [VOLPATH_FRAME_LAYOUT, VOLPATH_SCENE_LAYOUT],
    compute: { module, entryPoint: 'cs' },
  };
}

export function volpathBlitPipeline(
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
): RenderPipelineSpec {
  return {
    label: 'mcpm-volpath-blit',
    layout: [VOLPATH_BLIT_LAYOUT],
    vertex: { module: vertexWgsl, entryPoint: 'vs' },
    fragment: {
      module: volpathBlitWgsl,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
