import { THUMBNAIL_FOOTPRINT_PADDING } from '../data/thumbnailFootprintPadding.constants';
import type { GalaxyCatalogId } from '../../@types/GalaxyCatalogId';

/**
 * A source's drawn soft glow (point sprite and procedural disc), against the padded footprint.
 * A famous galaxy's is its true size, so a calibrated picture takes over without a step.
 */
export function glowSizeScale(source: GalaxyCatalogId): number {
  return source === 'famousGalaxy' ? 1 / THUMBNAIL_FOOTPRINT_PADDING : 1;
}
