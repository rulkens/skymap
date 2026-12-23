import type { BarCandidate } from '../@types/discFinder/BarCandidate';
import type { GalaxyMeasures } from '../@types/discFinder/GalaxyMeasures';

/** The classifiers' inputs, in the order `typeWeights` and `barWeights` were fitted in. */
export function galaxyFeatures(
  m: GalaxyMeasures,
  bar: BarCandidate,
  colour: readonly number[],
): number[] {
  const flat = 1 - m.axisRatio;
  return [
    flat,
    flat * flat,
    m.concentration,
    m.sersicIndex,
    m.bulgeShare,
    m.bulgeRadius,
    Math.sqrt(m.knots),
    m.roughness,
    m.lopsided,
    m.outerTwoFold,
    Math.min(m.winding, 3),
    m.asymmetry,
    m.offset,
    m.discConfidence,
    bar.strength,
    bar.twist,
    bar.boxiness,
    bar.after,
    bar.elongation,
    bar.minorness,
    bar.ellipse.a,
    bar.strength * bar.elongation,
    bar.minorness * flat,
    bar.contrast,
    bar.flatness,
    bar.cutoff,
    bar.reach,
    ...colour,
  ];
}
