/**
 * A second batch inside the galaxy pick pass: the pick depth attachment is shared, so a closer
 * galaxy fragment wins the pixel over an occluded ring. Integer target, hence no blend.
 */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StructureMarkerRingPickOptions } from '../../@types/StructureMarkerRingPickOptions';
import RING_PICK_VS from '../../../../../services/gpu/shaders/structureMarker/ring.wesl?static';
import RING_PICK_FS from '../../../../../services/gpu/shaders/structureMarker/ringPick.wesl?static';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../../services/engine/frame/pickProgram';
import { MARKER_LAYOUT } from '../layouts/structureMarkerLayout';
import { MARKER_VERTEX_BUFFERS } from '../layouts/structureMarkerVertexLayout';

export function structureMarkerRingPickPipeline(
  opts: StructureMarkerRingPickOptions,
): RenderPipelineSpec {
  const { slab } = opts;
  return {
    label: 'structure-marker-ring-pick-pipeline',
    layout: MARKER_LAYOUT,
    vertex: { module: RING_PICK_VS, entryPoint: 'vs', buffers: MARKER_VERTEX_BUFFERS },
    fragment: {
      module: RING_PICK_FS,
      entryPoint: slab === NEAR0 ? 'fsRingPickBanded' : 'fsRingPick',
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: pickDepthFormat(slab),
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[slab]!),
    },
  };
}
