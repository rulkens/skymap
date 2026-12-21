import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { AERIAL_APPLY_LAYOUT } from '../render/layouts/aerialApplyLayout';
import APPLY from '../../../../services/gpu/shaders/atmosphere/aerialPerspective/fragment.wesl?static';

// No `depthStencil` state for the main view: the step declares `depth: { sample }` and opens
// the pass with NO depth attachment (WebGPU forbids sampling a view attached to the same
// pass), and a pipeline carrying a depth state is invalid against an attachment-less pass.
// Scene depth arrives at binding 8 instead.
export function aerialApplyPipelineSpec(
  label: string,
  entryPoint: string,
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
  depthStencil?: GPUDepthStencilState,
  fragmentModule: ShaderSource = APPLY,
): RenderPipelineSpec {
  return {
    label,
    layout: [AERIAL_APPLY_LAYOUT],
    vertex: { module: APPLY, entryPoint: 'vs' },
    fragment: { module: fragmentModule, entryPoint, targets: [{ format: targetFormat, blend }] },
    primitive: { topology: 'triangle-list' },
    ...(depthStencil === undefined ? {} : { depthStencil }),
  };
}
