import type { BulgeFit } from '../../../@types/matcher/BulgeFit';
import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import type { DiscOutline } from '../../../@types/matcher/DiscOutline';
import type { DiscRing } from '../../../@types/matcher/DiscRing';
import type { GalaxyMeasures } from '../../../@types/matcher/GalaxyMeasures';
import { discToPhoto } from '../../../../famous-curator/ui/trace/utils/discToPhoto';
import { sampleBilinear } from '../structureTrace/grid/sampleBilinear';
import { blurImage } from './blurImage';
import { UNTURNED } from './discFinder.constants';

/** The type cues, from the rings of a deprojected disc. */
export function measureGalaxy(
  image: DiscFinderImage,
  knot: Uint8Array,
  raw: DiscFinderImage,
  outline: DiscOutline,
  rings: readonly DiscRing[],
  bulge: BulgeFit,
): GalaxyMeasures {
  const { disc } = outline;
  let total = 0;
  const light = rings.map((ring, i) => {
    const step = ring.radius - (rings[i - 1]?.radius ?? 0);
    return (total += ring.mean * ring.radius * step);
  });
  const holding = (share: number) => rings[light.findIndex((v) => v >= share * total)]?.radius ?? 1;

  const soft = blurImage(image, 0.006 * Math.max(image.width, image.height));
  let knotLight = 0;
  let allLight = 0;
  let difference = 0;
  let sum = 0;
  for (let i = 1; i <= 30; i++) {
    const r = i / 31;
    for (let k = 0; k < 60; k++) {
      const t = (2 * Math.PI * k) / 60;
      const [x, y] = discToPhoto(disc, UNTURNED, r * Math.cos(t), r * Math.sin(t));
      if (x < 0 || y < 0 || x > image.width - 1 || y > image.height - 1) continue;
      const value = sampleBilinear(soft.data, soft.width, soft.height, x, y);
      const mirrored = sampleBilinear(
        soft.data,
        soft.width,
        soft.height,
        2 * disc.centerPx[0] - x,
        2 * disc.centerPx[1] - y,
      );
      difference += Math.abs(value - mirrored) * r;
      sum += (value + mirrored) * r;
      if (r < 0.15 || r > 0.8) continue;
      const at = Math.round(y) * image.width + Math.round(x);
      allLight += raw.data[at]!;
      if (knot[at]) knotLight += raw.data[at]! - image.data[at]!;
    }
  }

  let rough = 0;
  let one = 0;
  let two = 0;
  let count = 0;
  let turned = 0;
  let weight = 0;
  rings.forEach((ring, i) => {
    if (ring.radius < 0.2 || ring.radius > 0.85) return;
    let residual = 0;
    const n = ring.samples.length;
    for (let k = 0; k < n; k++) {
      const t = (2 * Math.PI * k) / n;
      const smooth =
        ring.mean *
        (1 +
          ring.amplitude[0]! * Math.cos(t - ring.phase[0]!) +
          ring.amplitude[1]! * Math.cos(2 * (t - ring.phase[1]!)));
      residual += (ring.samples[k]! - smooth) ** 2;
    }
    rough += Math.sqrt(residual / n) / (ring.mean || 1);
    count++;
    if (ring.radius < 0.35) return;
    one += ring.amplitude[0]!;
    two += ring.amplitude[1]!;
    const before = rings[i - 1]!;
    const step = Math.atan(Math.tan(2 * (ring.phase[1]! - before.phase[1]!))) / 2;
    const strength = Math.min(ring.amplitude[1]!, before.amplitude[1]!);
    turned += (step / Math.log(ring.radius / before.radius)) * strength;
    weight += strength;
  });
  const outer = rings.filter((r) => r.radius >= 0.35 && r.radius <= 0.85).length;

  return {
    axisRatio: disc.axisRatio,
    concentration: Math.log(holding(0.8) / holding(0.2)),
    sersicIndex: bulge.n,
    bulgeShare: bulge.share,
    bulgeRadius: bulge.radius,
    knots: knotLight / (allLight || 1),
    roughness: rough / (count || 1),
    lopsided: one / (outer || 1),
    outerTwoFold: two / (outer || 1),
    winding: Math.abs(turned / (weight || 1)),
    asymmetry: difference / (sum || 1),
    offset:
      Math.hypot(
        disc.centerPx[0] - outline.outerCentre[0],
        disc.centerPx[1] - outline.outerCentre[1],
      ) / disc.radiusPx,
    discConfidence: outline.confidence,
  };
}
