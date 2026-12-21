/**
 * bloomPyramidPipelines — the bloom pyramid's pipelines as data. Every bloom shader
 * binds sampler@0, texture@1, uniform@2, so one layout serves them all and any
 * bind group binds on any pipeline.
 */

import { specFamily } from '../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../shaders/bloom/vertex.wesl?static';
import BRIGHT_FRAGMENT from '../shaders/bloom/brightFragment.wesl?static';
import DOWNSAMPLE_FRAGMENT from '../shaders/bloom/downsampleFragment.wesl?static';
import UPSAMPLE_FRAGMENT from '../shaders/bloom/upsampleFragment.wesl?static';
import FOLD_FRAGMENT from '../shaders/bloom/foldFragment.wesl?static';
import STREAK_FRAGMENT from '../shaders/bloom/streakFragment.wesl?static';
import VEIL_FRAGMENT from '../shaders/bloom/veilFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../lib/blendStates';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const BLOOM_LAYOUT = bindGroupLayoutSpec('bloomPyramid-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'uniform'),
]);

// dst − src: band's coarse draw takes the blurred level off the fine one. One
// call site, so it stays here rather than in `blendStates.ts` (see its header).
export const REVERSE_SUBTRACT_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
};

const STAGES = {
  bright: { fragment: BRIGHT_FRAGMENT },
  downsample: { fragment: DOWNSAMPLE_FRAGMENT },
  upsample: { fragment: UPSAMPLE_FRAGMENT, blend: ADDITIVE_BLEND },
  fold: { fragment: FOLD_FRAGMENT, blend: ADDITIVE_BLEND },
  band: { fragment: UPSAMPLE_FRAGMENT, blend: REVERSE_SUBTRACT_BLEND },
  streak: { fragment: STREAK_FRAGMENT },
  veil: { fragment: VEIL_FRAGMENT },
} satisfies Record<string, { fragment: ShaderSource; blend?: GPUBlendState }>;

export const bloomPipeline = specFamily(function bloomPipeline(
  stage: keyof typeof STAGES,
  hdrFormat: GPUTextureFormat,
): RenderPipelineSpec {
  const { fragment, blend } = STAGES[stage] as { fragment: ShaderSource; blend?: GPUBlendState };
  const target: GPUColorTargetState = blend ? { format: hdrFormat, blend } : { format: hdrFormat };
  return {
    label: `bloomPyramid-${stage}-pipeline`,
    layout: [BLOOM_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: { module: fragment, entryPoint: 'fs', targets: [target] },
    primitive: { topology: 'triangle-list' },
  };
});
