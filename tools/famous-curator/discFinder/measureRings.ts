import type { DiscGeometry } from '../@types/trace/DiscGeometry';
import { discToPhoto } from '../ui/trace/utils/discToPhoto';
import type { DiscFinderImage } from '../@types/discFinder/DiscFinderImage';
import type { DiscRing } from '../@types/discFinder/DiscRing';
import { sampleBilinear } from '../../utils/image/sampleBilinear';
import { quantileOf } from '../../utils/math/quantileOf';
import { UNTURNED } from './discFinder.constants';

const SAMPLES = 96;

export function measureRings(
  image: DiscFinderImage,
  disc: DiscGeometry,
  radii: readonly number[],
): DiscRing[] {
  return radii.map((radius) => {
    const samples = new Float64Array(SAMPLES);
    let sum = 0;
    for (let k = 0; k < SAMPLES; k++) {
      const t = (2 * Math.PI * k) / SAMPLES;
      const [x, y] = discToPhoto(disc, UNTURNED, radius * Math.cos(t), radius * Math.sin(t));
      samples[k] = sampleBilinear(image.data, image.width, image.height, x, y);
      sum += samples[k]!;
    }
    const amplitude: number[] = [];
    const phase: number[] = [];
    for (let m = 1; m <= 4; m++) {
      let re = 0;
      let im = 0;
      for (let k = 0; k < SAMPLES; k++) {
        const t = (2 * Math.PI * m * k) / SAMPLES;
        re += samples[k]! * Math.cos(t);
        im += samples[k]! * Math.sin(t);
      }
      amplitude.push((2 * Math.hypot(re, im)) / (sum || 1));
      phase.push(Math.atan2(im, re) / m);
    }
    return {
      radius,
      median: quantileOf(samples, 0.5),
      mean: sum / SAMPLES,
      samples,
      amplitude,
      phase,
    };
  });
}
