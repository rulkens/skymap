import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** @group(1) of the survey's render pipelines: how a draw reads the cut's lists. */
export const STAR_CUT_DRAW_LAYOUT = bindGroupLayoutSpec('star-cut-draw-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.VERTEX, 'uniform'),
]);
