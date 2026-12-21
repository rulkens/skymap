import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StarCatalogDef } from './StarCatalogDef';

/**
 * The survey (Gaia bin) stars as additive point sprites in the depthless HDR accumulation. A
 * catalog goes in with `uploadStarCatalog`, its chunks with `uploadStarChunk` / `evictStarChunk`;
 * the per-frame octree cut runs on the GPU (`dispatchStarCut`) and each stream draws with one
 * `drawIndirect` (`drawStarCutStream`).
 */
export type StarCatalogRenderer = Renderer<StarCatalogDef>;
