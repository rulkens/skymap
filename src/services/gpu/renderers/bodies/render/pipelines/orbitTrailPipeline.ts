/**
 * orbitTrailPipeline: additive, depthless, cull-none ribbons. No depthStencil: the HDR target has
 * no depth attachment, and declaring a depth format for a depthless pass errors.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { OrbitTrailPipelineOptions } from '../../@types/OrbitTrailPipelineOptions';
import VERTEX from '../../../../shaders/bodies/orbitTrail/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/orbitTrail/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../lib/blendStates';
import { ORBIT_TRAIL_LAYOUT } from '../layouts/orbitTrailLayout';
import { ORBIT_TRAIL_VERTEX_LAYOUT } from '../layouts/orbitTrailVertexLayout';

export function orbitTrailPipeline(opts: OrbitTrailPipelineOptions): RenderPipelineSpec {
  return {
    label: 'orbit-trail-ribbon-pipeline',
    layout: [ORBIT_TRAIL_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vsRibbon', buffers: ORBIT_TRAIL_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
