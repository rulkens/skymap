import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { SurfaceTileDef } from './SurfaceTileDef';

/**
 * One instanced indexed draw of the resident virtual-texture surface patches over the base globe:
 * a value of specs and resources. Draws with `drawSurfaceTiles`, which takes the tile atlas and
 * effect maps on every call (this owns neither).
 */
export type SurfaceTileRenderer = Renderer<SurfaceTileDef>;
