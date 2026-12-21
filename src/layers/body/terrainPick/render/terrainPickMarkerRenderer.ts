/**
 * terrainPickMarkerRenderer: the terrain-pick debug marker: one screen-facing proxy quad, one
 * ray-traced sphere, one analytic `frag_depth` against the SAME depth attachment and convention
 * the surface tiles use. TWO draws of it, a dim depth-blind underlay then the depth-tested marker
 * over it, so the part the terrain hides stays visible AS hidden and the buried fraction is the
 * measurement. Depth intent is `'nearer'`, not the tiles' `'nearer-or-equal'`: a tie belongs to
 * the terrain, or a marker exactly on the surface would hide the seam.
 */

import type { TerrainPickMarkerRenderer } from '../@types/TerrainPickMarkerRenderer';
import type { TerrainPickMarkerRendererOptions } from '../@types/TerrainPickMarkerRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { TERRAIN_PICK_MARKER_UNIFORMS } from '../data/terrainPickMarkerUniforms';
import { terrainPickMarkerPipeline } from './pipelines/terrainPickMarkerPipeline';

export function createTerrainPickMarkerRenderer(
  device: GPUDevice,
  opts: TerrainPickMarkerRendererOptions,
): TerrainPickMarkerRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'terrainPickMarker',
      specs: {
        occluded: terrainPickMarkerPipeline({ ...opts, variant: 'occluded' }),
        marker: terrainPickMarkerPipeline({ ...opts, variant: 'marker' }),
      },
      resources: {
        uniforms: uniformBuffer('terrain-pick-marker-uniforms', TERRAIN_PICK_MARKER_UNIFORMS.size),
        scratch: scratch('terrain-pick-marker-scratch', { floats: TERRAIN_PICK_MARKER_UNIFORMS.size / 4 }),
      },
    }),
  );
}
