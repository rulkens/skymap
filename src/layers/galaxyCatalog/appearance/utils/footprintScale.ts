import { THUMBNAIL_FOOTPRINT_PADDING } from '../data/thumbnailFootprintPadding.constants';
import type { GalaxyCatalogId } from '../../@types/GalaxyCatalogId';

/**
 * What a source draws close up (disc, uncalibrated picture, point sprite), against the padded
 * footprint. A famous galaxy's is its true size; far off its dot is padded like any other.
 */
export function footprintScale(source: GalaxyCatalogId): number {
  return source === 'famousGalaxy' ? 1 / THUMBNAIL_FOOTPRINT_PADDING : 1;
}
