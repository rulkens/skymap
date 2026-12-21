/** satellitePointPipeline: the additive dot, into the depthless HDR target. */

import VERTEX from '../../../../../services/gpu/shaders/satellites/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/satellites/points/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SatellitePointPipelineOptions } from '../../@types/SatellitePointPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { SATELLITE_INSTANCE_VERTEX_LAYOUT } from '../layouts/satelliteInstanceVertexLayout';
import { SATELLITE_POINTS_LAYOUT } from '../layouts/satellitePointsLayout';

export function satellitePointPipeline(opts: SatellitePointPipelineOptions): RenderPipelineSpec {
  return {
    label: 'satellite-points-pipeline',
    layout: [SATELLITE_POINTS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [SATELLITE_INSTANCE_VERTEX_LAYOUT] },
    // No depthStencil: the hdr target has no depth attachment.
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
