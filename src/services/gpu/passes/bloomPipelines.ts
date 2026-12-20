/**
 * bloomPipelines — the bloom pyramid's pipelines as data. Every bloom shader
 * binds sampler@0, texture@1, uniform@2, so one layout serves them all and any
 * bind group binds on any pipeline.
 */

import vertexCode from '../shaders/bloom/vertex.wesl?static';
import brightFragmentCode from '../shaders/bloom/brightFragment.wesl?static';
import downsampleFragmentCode from '../shaders/bloom/downsampleFragment.wesl?static';
import upsampleFragmentCode from '../shaders/bloom/upsampleFragment.wesl?static';
import foldFragmentCode from '../shaders/bloom/foldFragment.wesl?static';
import streakFragmentCode from '../shaders/bloom/streakFragment.wesl?static';
import veilFragmentCode from '../shaders/bloom/veilFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

const VERTEX: ShaderSource = { label: 'bloom.vertex', code: vertexCode };
export const BRIGHT_FRAGMENT: ShaderSource = {
  label: 'bloom.brightFragment',
  code: brightFragmentCode,
};
export const DOWNSAMPLE_FRAGMENT: ShaderSource = {
  label: 'bloom.downsampleFragment',
  code: downsampleFragmentCode,
};
export const UPSAMPLE_FRAGMENT: ShaderSource = {
  label: 'bloom.upsampleFragment',
  code: upsampleFragmentCode,
};
export const FOLD_FRAGMENT: ShaderSource = { label: 'bloom.foldFragment', code: foldFragmentCode };
export const STREAK_FRAGMENT: ShaderSource = {
  label: 'bloom.streakFragment',
  code: streakFragmentCode,
};
export const VEIL_FRAGMENT: ShaderSource = { label: 'bloom.veilFragment', code: veilFragmentCode };

export const BLOOM_LAYOUT = bindGroupLayoutSpec('bloomPyramid-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
]);

// dst − src: band's coarse draw takes the blurred level off the fine one. One
// call site, so it stays here rather than in `blendStates.ts` (see its header).
export const REVERSE_SUBTRACT_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
};

/** One stage: the shared vertex plus the stage's fragment, into one HDR target with its blend. */
export function bloomPipeline(
  stage: string,
  fragment: ShaderSource,
  hdrFormat: GPUTextureFormat,
  blend?: GPUBlendState,
): RenderPipelineSpec {
  const target: GPUColorTargetState = blend ? { format: hdrFormat, blend } : { format: hdrFormat };
  return {
    label: `bloomPyramid-${stage}-pipeline`,
    layout: [BLOOM_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: { module: fragment, entryPoint: 'fs', targets: [target] },
    primitive: { topology: 'triangle-list' },
  };
}
