/** aerialPerspectivePipelines — the froxel bake, the depth-keyed apply, and the probe-sky variants. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { DUAL_SOURCE_BLEND } from '../../../../data/rendering/dualSourceBlend';
import { PROBE_FACE_DEPTH_STATE } from '../data/probeFaceDepthState';
import bakeCode from '../../../../services/gpu/shaders/atmosphere/aerialPerspective/bake.wesl?static';
import applyCode from '../../../../services/gpu/shaders/atmosphere/aerialPerspective/fragment.wesl?static';
import dualSourceCode from '../../../../services/gpu/shaders/atmosphere/aerialPerspective/fragmentDualSource.wesl?static';

/** HDR in-scatter exceeds 1.0, so the volumes cannot be an 8-bit format. */
export const FROXEL_FORMAT: GPUTextureFormat = 'rgba16float';

const BAKE: ShaderSource = { label: 'atmosphere.aerialPerspective.bake', code: bakeCode };
const APPLY: ShaderSource = { label: 'atmosphere.aerialPerspective.fragment', code: applyCode };
const DUAL_SOURCE: ShaderSource = {
  label: 'atmosphere.aerialPerspective.fragmentDualSource',
  code: dualSourceCode,
};

// Mirrors `bake.wesl`'s `@group(0)` exactly. Explicit, never `layout: 'auto'`
// — auto-derived layouts are pipeline-specific even when the bindings match.
// `viewDimension: '3d'` is NOT optional: it defaults to '2d' and the bind
// group would be rejected against a 3D view.
export const BAKE_LAYOUT = bindGroupLayoutSpec('atmosphere-froxel-bgl', [
  { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  {
    binding: 6,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: FROXEL_FORMAT, viewDimension: '3d' },
  },
  {
    binding: 7,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: FROXEL_FORMAT, viewDimension: '3d' },
  },
]);

export const BAKE_PIPELINE: ComputePipelineSpec = {
  label: 'atmosphere-froxel-pipeline',
  layout: [BAKE_LAYOUT],
  compute: { module: BAKE, entryPoint: 'cs' },
};

// Mirrors the fragment's `@group(0)`. Binding 0 is FRAGMENT-only: the covering
// triangle reads no uniform.
export const APPLY_LAYOUT = bindGroupLayoutSpec('atmosphere-aerial-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 5, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
  {
    binding: 6,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '3d' },
  },
  {
    binding: 7,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '3d' },
  },
  { binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
]);

// The shell's two blends: one alpha channel cannot attenuate three wavelengths,
// so extinction rides a MULTIPLY draw (`dstFactor: 'src'` takes the source's own
// component, i.e. `dst *= src`) and the in-scatter an ADD draw over the same pixels.
const MULTIPLY_BLEND: GPUBlendState = {
  color: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' },
  alpha: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' },
};
const ADD_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
};

// No `depthStencil` state: the step declares `depth: { sample }` and opens the
// pass with NO depth attachment (WebGPU forbids sampling a view attached to
// the same pass), and a pipeline carrying a depth state is invalid against an
// attachment-less pass. Scene depth arrives at binding 8 instead.
function applyPipelineSpec(
  label: string,
  entryPoint: string,
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
  depthStencil?: GPUDepthStencilState,
  fragmentModule: ShaderSource = APPLY,
): RenderPipelineSpec {
  return {
    label,
    layout: [APPLY_LAYOUT],
    vertex: { module: APPLY, entryPoint: 'vs' },
    fragment: { module: fragmentModule, entryPoint, targets: [{ format: targetFormat, blend }] },
    primitive: { topology: 'triangle-list' },
    ...(depthStencil === undefined ? {} : { depthStencil }),
  };
}

export function applyMultiplyPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return applyPipelineSpec(
    'atmosphere-aerial-multiply-pipeline',
    'fsAerialMultiply',
    targetFormat,
    MULTIPLY_BLEND,
  );
}

export function applyAddPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return applyPipelineSpec(
    'atmosphere-aerial-add-pipeline',
    'fsAerialAdd',
    targetFormat,
    ADD_BLEND,
  );
}

export function applyDualSourcePipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return applyPipelineSpec(
    'atmosphere-aerial-dual-source-pipeline',
    'fsAerialDualSource',
    targetFormat,
    DUAL_SOURCE_BLEND,
    undefined,
    DUAL_SOURCE,
  );
}

export function skyMultiplyPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return applyPipelineSpec(
    'atmosphere-probe-sky-multiply-pipeline',
    'fsProbeSkyMultiply',
    targetFormat,
    MULTIPLY_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}

export function skyAddPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return applyPipelineSpec(
    'atmosphere-probe-sky-add-pipeline',
    'fsAerialAdd',
    targetFormat,
    ADD_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}
