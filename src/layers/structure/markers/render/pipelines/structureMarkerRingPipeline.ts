import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StructureMarkerPipelineOptions } from '../../@types/StructureMarkerPipelineOptions';
import RING from '../../../../../services/gpu/shaders/structureMarker/ring.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { MARKER_LAYOUT } from '../layouts/structureMarkerLayout';
import { MARKER_VERTEX_BUFFERS } from '../layouts/structureMarkerVertexLayout';

export function structureMarkerRingPipeline(
  opts: StructureMarkerPipelineOptions,
): RenderPipelineSpec {
  return {
    label: 'structure-marker-ring-pipeline',
    layout: MARKER_LAYOUT,
    vertex: { module: RING, entryPoint: 'vs', buffers: MARKER_VERTEX_BUFFERS },
    fragment: {
      module: RING,
      entryPoint: 'fs',
      // Premultiplied OVER: the ring is an opaque indicator edge, so it occludes.
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
