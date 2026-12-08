/**
 * Parity + ordering guard for the bloom-seeding constants. The resolved Sun
 * blooms only while `DEFAULT_BLOOM_THRESHOLD < STAR_KNEE <= STAR_EMISSIVE`.
 * Two of those live in shaders (`KNEE` in `lib/starKnee.wesl`, `EMISSIVE` in
 * `bodies/star/fragment.wesl`) as hand-written mirrors of
 * `starRenderConstants.ts`: `?static` WESL linking injects NO values, so a
 * test, not the compiler, keeps the two sides in step. Neither `.wesl` file
 * is a dedicated constant-mirror file, so only the two named constants are
 * asserted, with no sweep for orphans.
 */
import { describe, expect, it } from 'vitest';

import { STAR_KNEE, STAR_EMISSIVE } from '../../../../src/data/starRenderConstants';
import { DEFAULT_BLOOM_THRESHOLD } from '../../../../src/data/defaults';
import { readShaderSource } from '../../../../tools/utils/wgsl/readShaderSource';
import { weslF32Constant } from '../../../helpers/wesl/weslF32Constant';

describe('bloom-seeding constants parity + ordering', () => {
  it('WESL KNEE / EMISSIVE mirror their TS home', () => {
    const knee = weslF32Constant(
      readShaderSource('src/services/gpu/shaders/lib/starKnee.wesl'),
      'KNEE',
    );
    const emissive = weslF32Constant(
      readShaderSource('src/services/gpu/shaders/bodies/star/fragment.wesl'),
      'EMISSIVE',
    );

    expect(knee, `WESL KNEE (${knee}) does not match STAR_KNEE (${STAR_KNEE})`).toBe(STAR_KNEE);
    expect(
      emissive,
      `WESL EMISSIVE (${emissive}) does not match STAR_EMISSIVE (${STAR_EMISSIVE})`,
    ).toBe(STAR_EMISSIVE);
  });

  it('holds the DEFAULT_BLOOM_THRESHOLD < STAR_KNEE <= STAR_EMISSIVE ordering', () => {
    expect(
      DEFAULT_BLOOM_THRESHOLD,
      'bloom threshold must sit below the star knee so survey-star cores still clear it',
    ).toBeLessThan(STAR_KNEE);
    expect(
      STAR_KNEE,
      'star knee must sit at or below the emissive so the Sun disc seeds the glow',
    ).toBeLessThanOrEqual(STAR_EMISSIVE);
  });
});
