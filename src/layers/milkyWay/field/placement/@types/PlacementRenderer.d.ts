import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import type { PlacementDef } from './PlacementDef';

/** The GPU placement tiers and their CDF scans, made once. */
export type PlacementRenderer = Renderer<PlacementDef>;
