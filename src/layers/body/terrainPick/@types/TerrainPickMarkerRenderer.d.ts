import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { TerrainPickMarkerDef } from './TerrainPickMarkerDef';

/**
 * One analytic sphere at the terrain pick point, depth-tested against the surface tiles drawn in
 * the same render pass, over a dim depth-blind underlay of itself so the buried part still reads.
 * Every vector is in EYE-RELATIVE body-fixed metres, the frame `vp` already expects (see
 * `devTools/terrainPickMarker/io.wesl`). Draws with `drawTerrainPickMarker`.
 */
export type TerrainPickMarkerRenderer = Renderer<TerrainPickMarkerDef>;
