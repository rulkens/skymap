/** atmosphereShellPipelines — the three LUT bakes and the shell's MULTIPLY/ADD (or dual-source) draws. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { PROBE_FACE_DEPTH_STATE } from '../data/probeFaceDepthState';
import { DUAL_SOURCE_BLEND } from '../../../../data/rendering/dualSourceBlend';
import transmittanceCode from '../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';
import multiScatterCode from '../../../../services/gpu/shaders/atmosphere/multiScatterLut.wesl?static';
import skyViewCode from '../../../../services/gpu/shaders/atmosphere/skyViewLut.wesl?static';
import shellVsCode from '../../../../services/gpu/shaders/atmosphere/shell/vertex.wesl?static';
import shellFsCode from '../../../../services/gpu/shaders/atmosphere/shell/fragment.wesl?static';
import shellDualSourceCode from '../../../../services/gpu/shaders/atmosphere/shell/fragmentDualSource.wesl?static';

/** HDR in-scatter values exceed 1.0, so the LUTs cannot be an 8-bit format. */
export const LUT_FORMAT: GPUTextureFormat = 'rgba16float';

const TRANSMITTANCE: ShaderSource = {
  label: 'atmosphere.transmittanceLut',
  code: transmittanceCode,
};
const MULTI_SCATTER: ShaderSource = { label: 'atmosphere.multiScatterLut', code: multiScatterCode };
const SKY_VIEW: ShaderSource = { label: 'atmosphere.skyViewLut', code: skyViewCode };
const SHELL_VERTEX: ShaderSource = { label: 'atmosphere.shell.vertex', code: shellVsCode };
const SHELL_FRAGMENT: ShaderSource = { label: 'atmosphere.shell.fragment', code: shellFsCode };
const SHELL_DUAL_SOURCE: ShaderSource = {
  label: 'atmosphere.shell.fragmentDualSource',
  code: shellDualSourceCode,
};

// Layouts are explicit, never 'auto', and mirror each module's `@group(0)` exactly;
// a mismatch is a silent mis-index. group 0: [0] ScatteringParams, [1] storage tex.
export const TRANSMITTANCE_LAYOUT = bindGroupLayoutSpec('atmosphere-transmittance-bgl', [
  { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  {
    binding: 1,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: LUT_FORMAT },
  },
]);

export const TRANSMITTANCE_PIPELINE: ComputePipelineSpec = {
  label: 'atmosphere-transmittance-pipeline',
  layout: [TRANSMITTANCE_LAYOUT],
  compute: { module: TRANSMITTANCE, entryPoint: 'cs' },
};

// group 0: [0] ScatteringParams, [1] transmittance tex, [2] sampler, [3] storage tex.
export const MULTI_SCATTER_LAYOUT = bindGroupLayoutSpec('atmosphere-multiscatter-bgl', [
  { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  { binding: 1, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  {
    binding: 3,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: LUT_FORMAT },
  },
]);

export const MULTI_SCATTER_PIPELINE: ComputePipelineSpec = {
  label: 'atmosphere-multiscatter-pipeline',
  layout: [MULTI_SCATTER_LAYOUT],
  compute: { module: MULTI_SCATTER, entryPoint: 'cs' },
};

// group 0: [0] ScatteringParams, [1] SkyViewParams, [2] transmittance tex,
//          [3] multiScatter tex, [4] sampler, [5] storage tex.
export const SKY_VIEW_LAYOUT = bindGroupLayoutSpec('atmosphere-skyview-bgl', [
  { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
  { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  {
    binding: 5,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: LUT_FORMAT },
  },
]);

export const SKY_VIEW_PIPELINE: ComputePipelineSpec = {
  label: 'atmosphere-skyview-pipeline',
  layout: [SKY_VIEW_LAYOUT],
  compute: { module: SKY_VIEW, entryPoint: 'cs' },
};

// group 0: [0] AtmosphereUniforms, [1] sampler, [2] skyView tex, [3] transmittance
//          tex, [4] ring-alpha strip, [5] sampled scene depth, [6] its unproject frame.
export const SHELL_LAYOUT = bindGroupLayoutSpec('atmosphere-shell-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform' },
  },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
  { binding: 6, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
]);

// MULTIPLY: `dstFactor: 'src'` takes the source's OWN component, a per-channel `dst *= transmittance`.
const MULTIPLY_BLEND: GPUBlendState = {
  color: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' },
  alpha: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' },
};

// ADD: the compositor reads `foreground:0` alpha as STRAIGHT alpha (the background
// weight), which the two passes together leave as a single OVER draw would.
const ADD_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
};

// The draws differ ONLY in fragment entry point and blend; any drift in cull mode
// would make them cover different pixels and double-count or drop the limb.
// NO depthStencil for the main view: the step SAMPLES `foreground:0`'s depth rather than
// attaching it, and a pipeline naming a depth format is rejected by a pass that has none.
// A probe face attaches one, so the probe pair names it.
function shellPipelineSpec(
  label: string,
  entryPoint: string,
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
  depthStencil?: GPUDepthStencilState,
  fragmentModule: ShaderSource = SHELL_FRAGMENT,
): RenderPipelineSpec {
  return {
    label,
    layout: [SHELL_LAYOUT],
    vertex: {
      module: SHELL_VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 × f32 position
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
      ],
    },
    fragment: { module: fragmentModule, entryPoint, targets: [{ format: targetFormat, blend }] },
    primitive: {
      topology: 'triangle-list',
      // Both walls: the fragment splits duty by front_facing (see `fragment.wesl`).
      frontFace: 'ccw',
      cullMode: 'none',
    },
    ...(depthStencil === undefined ? {} : { depthStencil }),
  };
}

export function shellMultiplyPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return shellPipelineSpec(
    'atmosphere-shell-multiply-pipeline',
    'fsMultiply',
    targetFormat,
    MULTIPLY_BLEND,
  );
}

export function shellAddPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return shellPipelineSpec('atmosphere-shell-add-pipeline', 'fsAdd', targetFormat, ADD_BLEND);
}

export function shellDualSourcePipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return shellPipelineSpec(
    'atmosphere-shell-dual-source-pipeline',
    'fsDualSource',
    targetFormat,
    DUAL_SOURCE_BLEND,
    undefined,
    SHELL_DUAL_SOURCE,
  );
}

export function probeShellMultiplyPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return shellPipelineSpec(
    'atmosphere-probe-shell-multiply-pipeline',
    'fsMultiply',
    targetFormat,
    MULTIPLY_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}

export function probeShellAddPipelineSpec(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return shellPipelineSpec(
    'atmosphere-probe-shell-add-pipeline',
    'fsAdd',
    targetFormat,
    ADD_BLEND,
    PROBE_FACE_DEPTH_STATE,
  );
}
