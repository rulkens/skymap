import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import type { GalaxyAnalysis } from '../../../@types/matcher/GalaxyAnalysis';
import type { DiscGeometry } from '../../../../famous-curator/@types/trace/DiscGeometry';
import { findBar } from './findBar';
import { findDisc } from './findDisc';
import { fitBulge } from './fitBulge';
import { RING_COUNT, RING_FIRST } from './discFinder.constants';
import { measureGalaxy } from './measureGalaxy';
import { measureRings } from './measureRings';
import { prepareImage } from './prepareImage';
import { removeStars } from './removeStars';

const RADII = Array.from({ length: RING_COUNT }, (_, i) =>
  Math.exp(Math.log(RING_FIRST) * (1 - i / (RING_COUNT - 1))),
);

/**
 * Every measurement, before any decision. `known` is a disc already given (a face-on map), in
 * the input's pixels.
 */
export function analyseGalaxy(image: DiscFinderImage, known?: DiscGeometry): GalaxyAnalysis {
  const prepared = prepareImage(image);
  const { scale } = prepared;
  const { image: clean, knot } = removeStars(prepared.image, prepared.noise);
  const outline = known
    ? {
        disc: {
          ...known,
          centerPx: [known.centerPx[0] / scale, known.centerPx[1] / scale] as const,
          radiusPx: known.radiusPx / scale,
        },
        outerCentre: [known.centerPx[0] / scale, known.centerPx[1] / scale] as const,
        confidence: 1,
      }
    : findDisc(clean, prepared.noise);
  const rings = measureRings(clean, outline.disc, RADII);
  const bulge = fitBulge(rings);
  const bar = findBar(rings);
  const measures = measureGalaxy(clean, knot, prepared.image, outline, rings, bulge);
  return { clean, scale, outline, bulge, bar, measures };
}
