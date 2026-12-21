/** satellitePickPipeline: the same instances stamped wider as pick ids into the overlay pick target. */

import PICK from '../../../../../services/gpu/shaders/satellites/points/pick.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../../services/engine/frame/pickProgram';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { SATELLITE_INSTANCE_VERTEX_LAYOUT } from '../layouts/satelliteInstanceVertexLayout';
import { SATELLITE_POINTS_LAYOUT } from '../layouts/satellitePointsLayout';

export const SATELLITE_PICK_PIPELINE: RenderPipelineSpec = {
  label: 'satellite-points-pick-pipeline',
  layout: [SATELLITE_POINTS_LAYOUT],
  vertex: { module: PICK, entryPoint: 'vsPick', buffers: [SATELLITE_INSTANCE_VERTEX_LAYOUT] },
  fragment: { module: PICK, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
  depthStencil: {
    format: pickDepthFormat(NEAR0),
    depthWriteEnabled: true,
    depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[NEAR0]!),
  },
};
