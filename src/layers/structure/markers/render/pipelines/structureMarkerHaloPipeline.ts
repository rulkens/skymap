import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StructureMarkerPipelineOptions } from '../../@types/StructureMarkerPipelineOptions';
import HALO from '../../../../../services/gpu/shaders/structureMarker/halo.wesl?static';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { MARKER_LAYOUT } from '../layouts/structureMarkerLayout';
import { MARKER_VERTEX_BUFFERS } from '../layouts/structureMarkerVertexLayout';

export function structureMarkerHaloPipeline(
  opts: StructureMarkerPipelineOptions,
): RenderPipelineSpec {
  return {
    label: 'structure-marker-halo-pipeline',
    layout: MARKER_LAYOUT,
    vertex: { module: HALO, entryPoint: 'vs', buffers: MARKER_VERTEX_BUFFERS },
    fragment: {
      module: HALO,
      entryPoint: 'fs',
      // Additive: the halo is emissive glow, not an occluding overlay.
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // No depthStencil: markers are a UI overlay.
  };
}
