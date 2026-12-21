/** asteroidPointPipeline: the additive dot, into the depthless HDR target. */

import VERTEX from '../../../../../services/gpu/shaders/asteroids/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/asteroids/points/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { AsteroidPointPipelineOptions } from '../../@types/AsteroidPointPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { ASTEROID_POINTS_LAYOUT } from '../layouts/asteroidPointsLayout';

export function asteroidPointPipeline(opts: AsteroidPointPipelineOptions): RenderPipelineSpec {
  return {
    label: 'asteroid-points-pipeline',
    layout: [ASTEROID_POINTS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    // No depthStencil: the hdr target has no depth attachment.
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
