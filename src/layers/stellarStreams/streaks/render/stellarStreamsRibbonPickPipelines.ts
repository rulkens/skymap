/** stellarStreamsRibbonPickPipelines — the ribbon pick pipeline (r32uint, depth-tested in NEAR0) as data. */

import vsCode from '../../../../services/gpu/shaders/stellarStreams/ribbonPick/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/stellarStreams/ribbonPick/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../services/engine/frame/pickProgram';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { STELLAR_STREAM_RIBBON_RECORD_LANES } from '../data/stellarStreamRibbonRecord.constants';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'stellar-streams-ribbon-pick-vs', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'stellar-streams-ribbon-pick-fs', code: fsCode };

export const STELLAR_STREAMS_RIBBON_PICK_LAYOUT = bindGroupLayoutSpec(
  'stellar-streams-ribbon-pick-bgl',
  [bufferEntry(0, GPUShaderStage.VERTEX, 'uniform')],
);

export const STELLAR_STREAMS_RIBBON_PICK_PIPELINE: RenderPipelineSpec = {
  label: 'stellar-streams-ribbon-pick-pipeline',
  layout: [STELLAR_STREAMS_RIBBON_PICK_LAYOUT],
  vertex: {
    module: VERTEX,
    entryPoint: 'vs',
    buffers: [
      {
        arrayStride: STELLAR_STREAM_RIBBON_RECORD_LANES * 4,
        stepMode: 'instance',
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'float32x3' },
          { shaderLocation: 1, offset: 12, format: 'float32x3' },
          { shaderLocation: 2, offset: 24, format: 'float32' },
          { shaderLocation: 3, offset: 28, format: 'uint32' },
        ],
      },
    ],
  },
  fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: 'r32uint' }] },
  primitive: { topology: 'triangle-strip' },
  depthStencil: {
    format: pickDepthFormat(NEAR0),
    depthWriteEnabled: true,
    depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[NEAR0]!),
  },
};
