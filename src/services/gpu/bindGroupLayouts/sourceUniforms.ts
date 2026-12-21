/**
 * sourceUniforms — the points-only @group(2) SourceUniforms bind-group layout,
 * shared by GalaxyPointRenderer and GalaxyPickRenderer so each per-source bind
 * group is valid for either pipeline.
 *
 * One spec; WebGPU accepts any layout with equal entries, the const keeps them
 * single-sourced. Vertex-stage because the points vertex stage reads
 * `source.sourceCode`; the pipeline layout must still list every declared binding.
 */

import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const SOURCE_UNIFORMS_LAYOUT = bindGroupLayoutSpec('sourceUniforms-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
