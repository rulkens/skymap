import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StructureMarkersDef } from './StructureMarkersDef';

/**
 * One slab's halo + ring overlay for its structure categories: a value of specs and
 * resources. `drawStructureMarkers` packs, uploads and draws; `drawStructureMarkerPick`
 * stamps the rings of what it last uploaded.
 */
export type StructureMarkerRenderer = Renderer<StructureMarkersDef>;
