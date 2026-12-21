/**
 * generationUniformValues — pins the values the generation UBO is written from, and its
 * draw-stream determinism contract: `asymSeed`/`clumpSeed`/`waveSeed` are independent RNG streams,
 * so rerolling one must change only that stream's own values, never another stream's. That
 * family-isolation property is what lets a UI seed-dice button perturb "arm clumpiness" without
 * silently reshuffling the bar angle, the disk scale, or any other unrelated field.
 */
import { describe, expect, it } from 'vitest';
import { generationUniformValues } from '../../../../../src/services/engine/galaxyGenerator/v1/generationUniformValues';
import { carveDustLayout } from '../../../../../src/services/engine/galaxyGenerator/v1/carveDustLayout';
import { carveStarLayout } from '../../../../../src/services/engine/galaxyGenerator/v1/carveStarLayout';
import { classifyHubbleType } from '../../../../../src/services/engine/galaxyGenerator/shared/classifyHubbleType';
import { describeGalaxy } from '../../../../../src/services/engine/galaxyGenerator/shared/describeGalaxy';
import { grainScale } from '../../../../../src/services/engine/galaxyGenerator/v1/grainScale';
import { hiiPalette } from '../../../../../src/services/engine/galaxyGenerator/shared/hiiPalette';
import { splitStarBudget } from '../../../../../src/services/engine/galaxyGenerator/v1/splitStarBudget';
import type { ExtraGalaxySpec } from '../../../../../src/@types/galaxy/ExtraGalaxySpec';
import type { GalaxyParams } from '../../../../../src/@types/galaxy/GalaxyParams';

/** Arm-table lanes (within one 16-float arm record) by the RNG stream that draws them. */
const ARM_ASYM_LANES = [0, 1, 2, 3, 4, 5, 6, 7];
const ARM_CLUMP_LANES = [8, 9, 10, 11];
const ARM_WAVE_LANES = [12, 13, 14, 15];

type Values = ReturnType<typeof generationUniformValues>;

/** Every value as `name` (scalars) or `armTable[arm].lane` (arm records), so a diff names what moved. */
function flatten(v: Values): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, value] of Object.entries(v)) {
    if (typeof value === 'number') out.set(key, value);
    else if (key === 'armTable') {
      (value as number[][]).forEach((vec, i) =>
        vec.forEach((x, l) => out.set(`armTable[${Math.floor(i / 4)}].${(i % 4) * 4 + l}`, x)),
      );
    } else out.set(key, JSON.stringify(value) as never);
  }
  return out;
}

/** Names whose value differs between two flattened value sets. */
function changed(a: Values, b: Values): string[] {
  const fa = flatten(a);
  const fb = flatten(b);
  return [...fa.keys()].filter((k) => fa.get(k) !== fb.get(k));
}

const armLaneKeys = (lanes: readonly number[]): ((k: string) => boolean) => {
  return (k) => {
    const m = /^armTable\[\d+\]\.(\d+)$/.exec(k);
    return m !== null && lanes.includes(Number(m[1]));
  };
};

/** The whole front-end in one call, since every case below packs a preset. */
function values(params: GalaxyParams, extra: ExtraGalaxySpec | null = null): Values {
  const budget = splitStarBudget(classifyHubbleType(params.type), params);
  return generationUniformValues(describeGalaxy(params), params, budget, extra);
}

const SPIRAL_PARAMS: GalaxyParams = {
  type: 'Sb',
  shared: { seed: 5, asymSeed: 1, clumpSeed: 2, waveSeed: 3 },
  legacy: { starCount: 100000 },
};

describe('generationUniformValues', () => {
  it('derived scale constants follow the radius and the star budget', () => {
    const params: GalaxyParams = {
      type: 'Sb',
      shared: { radius: 2 },
      legacy: { starCount: 100000 },
    };
    const budget = splitStarBudget(classifyHubbleType(params.type), params);
    const v = values(params);

    // radius: 2 -> outerRadius = 10 * 2 = 20; diskScaleLen = 20 / 3.2 = 6.25.
    expect(v.outerRadius).toBeCloseTo(20, 6);
    expect(v.diskScaleLen).toBeCloseTo(6.25, 6);
    expect(v.starSize).toBeCloseTo(0.016 * 20 * grainScale(budget.totalStars), 6);
  });

  it('same params produce identical values', () => {
    expect(values(SPIRAL_PARAMS)).toEqual(values({ ...SPIRAL_PARAMS }));
  });

  it('asymSeed reroll changes only asymmetry-family values', () => {
    const diff = changed(
      values(SPIRAL_PARAMS),
      values({ ...SPIRAL_PARAMS, shared: { ...SPIRAL_PARAMS.shared, asymSeed: 99 } }),
    );
    const inFamily = armLaneKeys(ARM_ASYM_LANES);
    const scalars = new Set([
      'flattening',
      'asymmetry',
      'lopsidedAmp',
      'lopsidedAngle',
      'bulgeAxisZ',
      'cosBulge',
      'sinBulge',
      'bulgeConcentration',
      // weightSum sums the per-arm weights the asym stream draws (see spiralArms.ts:102-103).
      'weightSum',
    ]);
    expect(diff.length).toBeGreaterThan(0);
    for (const key of diff) expect(scalars.has(key) || inFamily(key), key).toBe(true);
  });

  it('clumpSeed reroll changes only the armTable clump lanes', () => {
    const diff = changed(
      values(SPIRAL_PARAMS),
      values({ ...SPIRAL_PARAMS, shared: { ...SPIRAL_PARAMS.shared, clumpSeed: 777 } }),
    );
    expect(diff.length).toBeGreaterThan(0);
    for (const key of diff) expect(armLaneKeys(ARM_CLUMP_LANES)(key), key).toBe(true);
  });

  it('waveSeed reroll changes only the armTable wave lanes', () => {
    const diff = changed(
      values(SPIRAL_PARAMS),
      values({ ...SPIRAL_PARAMS, shared: { ...SPIRAL_PARAMS.shared, waveSeed: 888 } }),
    );
    expect(diff.length).toBeGreaterThan(0);
    for (const key of diff) expect(armLaneKeys(ARM_WAVE_LANES)(key), key).toBe(true);
  });

  it('null extra is the identity transform', () => {
    const v = values(SPIRAL_PARAMS);
    expect(v.extraPos).toEqual([0, 0, 0, 0]);
    expect(v.extraScale).toBe(1);
    expect(v.extraRot).toEqual([1, 0, 1, 0]);
  });

  it('an ExtraGalaxySpec carries pos, scale and the cos/sin of rotY and tiltX', () => {
    const extra: ExtraGalaxySpec = {
      params: SPIRAL_PARAMS,
      pos: [3, 4, 5],
      scale: 2,
      rotY: Math.PI / 6,
      tiltX: Math.PI / 4,
    };
    const v = values(SPIRAL_PARAMS, extra);
    expect(v.extraPos).toEqual([3, 4, 5, 0]);
    expect(v.extraScale).toBe(2);
    expect(v.extraRot[0]).toBeCloseTo(Math.cos(Math.PI / 6), 6);
    expect(v.extraRot[1]).toBeCloseTo(Math.sin(Math.PI / 6), 6);
    expect(v.extraRot[2]).toBeCloseTo(Math.cos(Math.PI / 4), 6);
    expect(v.extraRot[3]).toBeCloseTo(Math.sin(Math.PI / 4), 6);
  });

  it('star and dust ranges mirror the carve fns, zero past the last', () => {
    const params: GalaxyParams = {
      type: 'SBb',
      shared: {},
      legacy: { starCount: 150000, spriteDust: 0.5 },
    };
    const category = classifyHubbleType(params.type);
    const budget = splitStarBudget(category, params);
    const starLayout = carveStarLayout(category, params, budget);
    const dustLayout = carveDustLayout(category, params, budget);
    const v = values(params);

    const quad = (r: { start: number; iterations: number; stride: number; popId: number }) => [
      r.start,
      r.iterations,
      r.stride,
      r.popId,
    ];
    expect(v.starRanges.slice(0, starLayout.ranges.length)).toEqual(starLayout.ranges.map(quad));
    expect(v.dustRanges.slice(0, dustLayout.ranges.length)).toEqual(dustLayout.ranges.map(quad));
    for (const pad of [
      ...v.starRanges.slice(starLayout.ranges.length),
      ...v.dustRanges.slice(dustLayout.ranges.length),
    ]) {
      expect(pad).toEqual([0, 0, 0, 0]);
    }
    expect(v.starRangeCount).toBe(starLayout.ranges.length);
    expect(v.dustRangeCount).toBe(dustLayout.ranges.length);
  });

  it('hii palette equals hiiPalette(metallicity)', () => {
    const params: GalaxyParams = {
      type: 'Sb',
      shared: { metallicity: 0.8 },
      legacy: { starCount: 100000 },
    };
    const v = values(params);
    const expected = hiiPalette(0.8);
    expect(v.hiiCore).toEqual([...expected.core, 0]);
    expect(v.hiiHalo).toEqual([...expected.halo, 0]);
  });

  it('category and numArms are correct for SBb (3, clamped arm count)', () => {
    const v = values({ type: 'SBb', shared: { armCount: 12 }, legacy: { starCount: 100000 } });
    expect(v.category).toBe(3);
    expect(v.numArms).toBe(8); // round(12) clamped to the armTable's 8 arms
  });
});
