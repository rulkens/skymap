import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import type { GalaxyDescription } from '../../../@types/matcher/GalaxyDescription';
import { analyseGalaxy } from './analyseGalaxy';
import { galaxyFeatures } from './galaxyFeatures';
import { measureColour } from './measureColour';
import { standardiseImage } from './standardiseImage';

/** Everything the decisions read; training and `findGalaxyDisc` both come through here. */
export function describeGalaxy(image: DiscFinderImage): GalaxyDescription {
  const photo = analyseGalaxy(image);
  const { disc } = photo.outline;
  const frame = standardiseImage(image, {
    ...disc,
    centerPx: [disc.centerPx[0] * photo.scale, disc.centerPx[1] * photo.scale],
    radiusPx: disc.radiusPx * photo.scale,
  });
  const standard = analyseGalaxy(frame.image, frame.disc);
  const features = galaxyFeatures(
    // Off-centre light and a poor ellipse only show in the whole photo.
    {
      ...standard.measures,
      offset: photo.measures.offset,
      discConfidence: photo.measures.discConfidence,
    },
    standard.bar,
    measureColour(frame.image, frame.disc),
  );
  return { photo, standard, features };
}
