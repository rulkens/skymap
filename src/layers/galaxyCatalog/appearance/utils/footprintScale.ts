import { THUMBNAIL_FOOTPRINT_PADDING } from '../data/thumbnailFootprintPadding.constants';
import type { GalaxyCatalogId } from '../../@types/GalaxyCatalogId';

/**
 * What a source draws (glows and uncalibrated picture), against the padded footprint. A famous
 * galaxy is never padded, so its glow hands over to its picture without a step.
 */
export function footprintScale(source: GalaxyCatalogId): number {
  return source === 'famousGalaxy' ? 1 / THUMBNAIL_FOOTPRINT_PADDING : 1;
}
