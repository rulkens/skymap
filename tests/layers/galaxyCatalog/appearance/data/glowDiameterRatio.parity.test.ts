/** Ties `GLOW_DIAMETER_RATIO` to the procedural disc's profile, which lives in WESL. */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLOW_DIAMETER_RATIO } from '../../../../../src/layers/galaxyCatalog/appearance/data/glowDiameterRatio.constants';
import { paddedRadiusMpc } from '../../../../../src/layers/galaxyCatalog/appearance/utils/paddedRadiusMpc';

const shader = readFileSync(
  'src/services/gpu/shaders/galaxyCatalog/proceduralDisks/fragment.wesl',
  'utf8',
);
const wgslConst = (name: string): number =>
  Number(new RegExp(`const ${name} = ([\\d.]+);`).exec(shader)![1]);

describe('GLOW_DIAMETER_RATIO', () => {
  it('ends the glow where the disc profile falls to 7% of its centre', () => {
    const profile = (r: number): number =>
      wgslConst('BULGE_WEIGHT') * Math.exp(-(r * r) / (2 * wgslConst('BULGE_SIGMA') ** 2)) +
      wgslConst('DISK_WEIGHT') * Math.exp(-r / wgslConst('DISK_SCALE'));
    // Radius 1 is the quad's half side; the true diameter's is D/2.
    const trueRadiusKpc = 25;
    const quadHalfSideKpc = paddedRadiusMpc(2 * trueRadiusKpc) * 1000;
    const edge = (GLOW_DIAMETER_RATIO * trueRadiusKpc) / quadHalfSideKpc;

    expect(profile(edge) / profile(0)).toBeCloseTo(0.07, 2);
  });
});
