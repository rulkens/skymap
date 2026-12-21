/** asteroidPickPipeline: the same dots, wider, as pick words into the overlay pick target. */

import VERTEX from '../../../../../services/gpu/shaders/asteroids/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/asteroids/points/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../../services/engine/frame/pickProgram';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { ASTEROID_POINTS_LAYOUT } from '../layouts/asteroidPointsLayout';

export const ASTEROID_PICK_PIPELINE: RenderPipelineSpec = {
  label: 'asteroid-points-pick-pipeline',
  layout: [ASTEROID_POINTS_LAYOUT],
  vertex: { module: VERTEX, entryPoint: 'vsPick' },
  fragment: { module: FRAGMENT, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
  depthStencil: {
    format: pickDepthFormat(NEAR0),
    depthWriteEnabled: true,
    depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[NEAR0]!),
  },
};
