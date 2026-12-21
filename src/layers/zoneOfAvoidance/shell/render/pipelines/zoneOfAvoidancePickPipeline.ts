/** zoneOfAvoidancePickPipeline: the band's pick twin, r32uint (no blend: integer targets cannot) and depth-tested in COSMO. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import VERTEX from '../../../../../services/gpu/shaders/zoneOfAvoidance/vertex.wesl?static';
import FRAGMENT_PICK from '../../../../../services/gpu/shaders/zoneOfAvoidance/fragmentPick.wesl?static';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { ZONE_OF_AVOIDANCE_LAYOUT } from '../layouts/zoneOfAvoidanceLayout';

export function zoneOfAvoidancePickPipeline(): RenderPipelineSpec {
  return {
    label: 'zoneOfAvoidance-pick-pipeline',
    layout: [ZONE_OF_AVOIDANCE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT_PICK,
      entryPoint: 'fsPick',
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: 'depth24plus',
      depthWriteEnabled: true,
      // COSMO's convention (slabs.ts) is non-reversed depth.
      depthCompare: resolveDepthCompare('nearer', false),
    },
  };
}
