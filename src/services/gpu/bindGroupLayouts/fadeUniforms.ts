/**
 * fadeUniforms — the universal @group(1) FadeUniforms bind-group layout.
 *
 * One spec; WebGPU accepts any layout with equal entries, the const keeps them
 * single-sourced. A bind group built from `bindGroupLayout(device, FADE_UNIFORMS_LAYOUT)`
 * is valid in every pipeline that lists the spec (the `layout: 'auto'` pipelines are not).
 *
 * Fragment-only: points, filaments, volumes and labels multiply opacity into
 * fragment alpha; no consumer reads it in the vertex stage.
 */

import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const FADE_UNIFORMS_LAYOUT = bindGroupLayoutSpec('fadeUniforms-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
]);
