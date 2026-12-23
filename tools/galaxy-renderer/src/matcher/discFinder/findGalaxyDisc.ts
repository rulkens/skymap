import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import type { DiscGeometry } from '../../../../famous-curator/@types/trace/DiscGeometry';
import type { GalaxyDiscFinding } from '../../../@types/matcher/GalaxyDiscFinding';
import { photoToDisc } from '../../../../famous-curator/ui/trace/utils/photoToDisc';
import { classProbabilities } from './classProbabilities';
import { decideType } from './decideType';
import { describeGalaxy } from './describeGalaxy';
import {
  BAR_INCLINED_AXIS_RATIO,
  BAR_INCLINED_MIN_ODDS,
  BAR_MIN_AXIS_RATIO,
  INNER_DISC_ELONGATION,
  INNER_DISC_MINORNESS,
  INNER_DISC_PENALTY,
  UNTURNED,
} from './discFinder.constants';
import { barWeights } from './barWeights';
import { typeWeights } from './typeWeights';

/**
 * Centre, disc, type and bar of one galaxy photo. Pure and synchronous (under two
 * seconds), so it can run in a worker.
 */
export function findGalaxyDisc(image: DiscFinderImage): GalaxyDiscFinding {
  const { photo, standard, features } = describeGalaxy(image);
  const { scale, outline } = photo;
  const { bar } = standard;
  const inPhoto = (d: DiscGeometry): DiscGeometry => ({
    ...d,
    centerPx: [d.centerPx[0] * scale, d.centerPx[1] * scale],
    radiusPx: d.radiusPx * scale,
  });
  const { type, confidence } = decideType(classProbabilities(features, typeWeights));
  const irregular = type === 'irregular';

  // An irregular's bright centre wanders, so its disc is centred on the outer light instead.
  const { centerPx: nucleus, radiusPx, paDeg, axisRatio } = outline.disc;
  const disc = {
    centerPx: irregular ? outline.outerCentre : nucleus,
    radiusPx,
    paDeg,
    axisRatio,
  };
  const [nx, ny] = photoToDisc(disc, UNTURNED, nucleus[0], nucleus[1]);

  // Ellipticals keep the candidate's geometry but get no confidence.
  const measurable = axisRatio >= BAR_MIN_AXIS_RATIO;
  const disky = type !== 'elliptical' && type !== 'unsure';
  const innerDisc = bar.minorness < INNER_DISC_MINORNESS && bar.elongation > INNER_DISC_ELONGATION;
  const odds =
    measurable && disky
      ? classProbabilities(features, barWeights)[0]! * (innerDisc ? INNER_DISC_PENALTY : 1)
      : 0;

  const needed = axisRatio < BAR_INCLINED_AXIS_RATIO ? BAR_INCLINED_MIN_ODDS : 0;
  const barOdds = odds < needed ? 0 : odds;

  return {
    disc: inPhoto(disc),
    inclination: Math.acos(Math.min(1, axisRatio)),
    discConfidence: irregular ? outline.confidence / 2 : outline.confidence,
    nucleusOffsetPx: [
      (nucleus[0] - disc.centerPx[0]) * scale,
      (nucleus[1] - disc.centerPx[1]) * scale,
    ],
    type,
    typeConfidence: confidence,
    bar: measurable ? { ...bar.ellipse, x: nx, y: ny } : null,
    barConfidence: barOdds,
  };
}
