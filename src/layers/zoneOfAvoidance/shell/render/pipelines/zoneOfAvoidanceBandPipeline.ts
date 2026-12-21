/** zoneOfAvoidanceBandPipeline: the visual band, pure additive (emissive dust glow) into the depthless HDR target. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ZoneOfAvoidanceRendererOptions } from '../../@types/ZoneOfAvoidanceRendererOptions';
import VERTEX from '../../../../../services/gpu/shaders/zoneOfAvoidance/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/zoneOfAvoidance/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { ZONE_OF_AVOIDANCE_LAYOUT } from '../layouts/zoneOfAvoidanceLayout';

export function zoneOfAvoidanceBandPipeline(
  opts: ZoneOfAvoidanceRendererOptions,
): RenderPipelineSpec {
  return {
    label: 'zoneOfAvoidance-pipeline',
    layout: [ZONE_OF_AVOIDANCE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
