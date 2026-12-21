/** stellarStreamsPipelines — the streak billboard pipeline as data. */

import vsCode from '../../../../services/gpu/shaders/stellarStreams/streaks/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/stellarStreams/streaks/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { STELLAR_STREAMS_RECORD_F32 } from '../../catalog/data/stellarStreamsFormat.constants';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'stellar-streams-vs', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'stellar-streams-fs', code: fsCode };

export const STELLAR_STREAMS_LAYOUT = bindGroupLayoutSpec('stellar-streams-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export function stellarStreamsPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'stellar-streams-pipeline',
    layout: [STELLAR_STREAMS_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: STELLAR_STREAMS_RECORD_F32 * 4,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },
            { shaderLocation: 1, offset: 12, format: 'float32x3' },
            { shaderLocation: 2, offset: 24, format: 'float32x4' },
          ],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
