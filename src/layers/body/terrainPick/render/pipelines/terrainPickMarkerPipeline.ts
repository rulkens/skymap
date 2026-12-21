/**
 * terrainPickMarkerPipeline: the marker's two draws, which differ only in fragment entry point and
 * depth state. `occluded` is deliberately depth-blind (`'always'`, writes none): it lays the WHOLE
 * silhouette down dim, and `marker` after it covers the visible part, leaving what the terrain buries.
 */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TerrainPickMarkerPipelineOptions } from '../../@types/TerrainPickMarkerPipelineOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/devTools/terrainPickMarker/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/devTools/terrainPickMarker/fragment.wesl?static';
import { TERRAIN_PICK_MARKER_LAYOUT } from '../layouts/terrainPickMarkerLayout';

export function terrainPickMarkerPipeline(
  opts: TerrainPickMarkerPipelineOptions,
): RenderPipelineSpec {
  const occluded = opts.variant === 'occluded';
  return {
    label: occluded ? 'terrain-pick-marker-occluded-pipeline' : 'terrain-pick-marker-pipeline',
    layout: [TERRAIN_PICK_MARKER_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: occluded ? 'fsOccluded' : 'fs',
      targets: [{ format: opts.targetFormat }], // opaque replace, alpha=1
    },
    // No culling: the quad is built about the camera axes, so its winding depends on which way those axes face.
    primitive: { topology: 'triangle-strip', cullMode: 'none' },
    depthStencil: occluded
      ? { format: opts.depthFormat, depthWriteEnabled: false, depthCompare: 'always' }
      : {
          format: opts.depthFormat,
          depthWriteEnabled: true,
          depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
        },
  };
}
