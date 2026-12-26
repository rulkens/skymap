import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { weslF32Constant } from '../../../helpers/wesl/weslF32Constant';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/pickDepthBands.wesl'),
  'utf8',
);

const band = (name: string): number => weslF32Constant(SOURCE, name);

describe('pickDepthBands.wesl ring band', () => {
  it('a structure ring ranks above both star bands and below the glints', () => {
    const ring = band('PICK_BAND_STRUCTURE_RING_EPS');
    expect(ring).toBeGreaterThan(band('PICK_BAND_SCENE_STAR_EPS'));
    expect(ring).toBeGreaterThan(band('PICK_BAND_SURVEY_STAR_EPS'));
    expect(ring).toBeLessThan(band('PICK_BAND_MOON_EPS'));
  });
});
