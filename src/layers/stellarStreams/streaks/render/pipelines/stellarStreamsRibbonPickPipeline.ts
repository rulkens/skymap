/** stellarStreamsRibbonPickPipeline: r32uint (no blend: integer targets cannot), depth-tested in the NEAR0 pick target. */

import VERTEX from '../../../../../services/gpu/shaders/stellarStreams/ribbonPick/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/stellarStreams/ribbonPick/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../../services/engine/frame/pickProgram';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { STELLAR_STREAMS_RIBBON_PICK_LAYOUT } from '../layouts/stellarStreamsRibbonPickLayout';
import { STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT } from '../layouts/stellarStreamsRibbonPickVertexLayout';

export function stellarStreamsRibbonPickPipeline(): RenderPipelineSpec {
  return {
    label: 'stellar-streams-ribbon-pick-pipeline',
    layout: [STELLAR_STREAMS_RIBBON_PICK_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT,
    },
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: 'r32uint' }] },
    primitive: { topology: 'triangle-strip' },
    depthStencil: {
      format: pickDepthFormat(NEAR0),
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[NEAR0]!),
    },
  };
}
