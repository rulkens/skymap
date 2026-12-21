import vsCode from '../../shaders/scalarVolume/vertex.wesl?static';
import fsCode from '../../shaders/scalarVolume/fragment.wesl?static';
import decayVsCode from '../../shaders/scalarVolume/vertexDecay.wesl?static';
import decayFsCode from '../../shaders/scalarVolume/decayFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { FADE_UNIFORMS_LAYOUT } from '../../bindGroupLayouts/fadeUniforms';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'scalarVolume.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'scalarVolume.fragment', code: fsCode };
const DECAY_VERTEX: ShaderSource = { label: 'scalarVolume.vertexDecay', code: decayVsCode };
const DECAY_FRAGMENT: ShaderSource = { label: 'scalarVolume.decayFragment', code: decayFsCode };

// Group 0 holds the uniforms, the volume and its sampler, the palette LUT (2D, see
// createPaletteTexture) and its sampler, and the jitter mask.
export const VOLUME_FIELD_LAYOUT = bindGroupLayoutSpec('scalarVolume-bgl-group0', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '3d' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  {
    binding: 3,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d' },
  },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  {
    binding: 5,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d' },
  },
]);

export const VOLUME_REGION_LAYOUT = bindGroupLayoutSpec('scalarVolume-bgl-region', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '3d' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

// Each field's march adds in scaled by the pass's blend constant (`inputs.weight`); at 1 this
// sums exactly as ADDITIVE_BLEND. Single site, so it stays here (blendStates.ts's rule).
const WEIGHTED_ADDITIVE_BLEND: GPUBlendState = {
  color: { srcFactor: 'constant', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'constant', dstFactor: 'one', operation: 'add' },
};

// Once per draw, never per field (that would fade the fields drawn before it). Single site too.
const DECAY_COMPONENT: GPUBlendComponent = {
  srcFactor: 'zero',
  dstFactor: 'one-minus-constant',
  operation: 'add',
};

// Explicit layouts, not 'auto': every march variant shares one layout (field group 0, the shared
// fade layout at 1, region at 2), so any field's bind groups fit any variant. `variant` is the
// REGION constant: 0 compiles the region code out (the spike measured an empty region branch at
// +0.1 ms), 1 the steady march, 2 the fading one. `levels` is the debug view.
export function volumeMarchPipeline(
  targetFormat: GPUTextureFormat,
  variant: number,
  levels: boolean,
): RenderPipelineSpec {
  return {
    label: `scalarVolume-pipeline-region${variant}${levels ? '-levels' : ''}`,
    layout: [VOLUME_FIELD_LAYOUT, FADE_UNIFORMS_LAYOUT, VOLUME_REGION_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs_main',
      buffers: [
        {
          arrayStride: 12,
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs_main',
      constants: { REGION: variant, LEVELS: Number(levels) },
      targets: [
        {
          format: targetFormat,
          blend: WEIGHTED_ADDITIVE_BLEND,
        },
      ],
    },
    primitive: {
      topology: 'triangle-list',
      cullMode: 'front', // ← back faces only; see fragment.wesl module header
    },
  };
}

export function volumeDecayPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'scalarVolume-decay-pipeline',
    layout: [],
    vertex: { module: DECAY_VERTEX, entryPoint: 'vs' },
    fragment: {
      module: DECAY_FRAGMENT,
      entryPoint: 'fs',
      targets: [
        { format: targetFormat, blend: { color: DECAY_COMPONENT, alpha: DECAY_COMPONENT } },
      ],
    },
  };
}
