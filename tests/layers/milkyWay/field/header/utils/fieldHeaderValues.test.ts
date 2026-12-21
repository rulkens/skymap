/**
 * `fieldHeaderValues` puts each input where the shader's `FieldUniforms` lane named for it
 * expects it; the byte offsets come from the shader (`FIELD_UNIFORMS`), so only which input
 * feeds which named lane is checked here. Sentinels are distinct non-zero integers.
 */
import { describe, expect, it } from 'vitest';

import type { FieldHeaderInput } from '../../../../../../src/layers/milkyWay/field/header/@types/FieldHeaderInput';
import { fieldHeaderValues } from '../../../../../../src/layers/milkyWay/field/header/utils/fieldHeaderValues';

// Distinct integers, exactly representable in f32, none of them 0 — so every
// sentinel lands in exactly one place and no zero-filled lane can match one.
const EMISSION_COUNT = 7;

const input: FieldHeaderInput = {
  camera: {
    eye: [11000, 11001, 11002],
    right: [12000, 12001, 12002],
    up: [12003, 12004, 12005],
    fwd: [12006, 12007, 12008],
    frustum: { tanLeft: 13000, tanRight: 13001, tanDown: 13003, tanUp: 13004 },
  },
  exposure: 13002,
  emissionCount: EMISSION_COUNT,
  primaryCount: 14002,
  targetSizePx: [15000, 15001],
  dust: {
    count: 14001,
    extinctionRgb: [17000, 17001, 17002],
    noise: { tileUnits: 18000, amplitude: 18001, cloudOffset: 18002, contrastExp: 18003 },
    carve: { carve: 28000, sharpness: 28001, stretch: 28002 },
    slices: { t1: 19000, t2: 19001, t3: 19002 },
    mapHeightPx: 16000,
    detail: 24000,
  },
  debugViews: { dust: 21000, ismMap: 21001, orientation: 21002, bubble: 21003 },
  galaxyWeight: 22000,
  ismMapChannels: {
    gasWeight: 23000,
    starsWeight: 23001,
    activityWeight: 23002,
    dustWeight: 23003,
  },
  hiiTexture: { scale: 25000, contrast: 25001 },
  ismMapSeeding: { weight: 27000, cap: 27001, globalMean: 27002 },
  youngStars: {
    contrastGamma: 29000,
    invMeanNorm: 29001,
    nearFadeStart: 29002,
    nearFadeEnd: 29003,
  },
  starGrainFeatureScale: 26000,
  starGrainWarpAmp: 30000,
  starGrainLodBias: 33000,
  starGrainFootprintAniso: 33001,
  starGrainMean: 33002,
  cutFloor: 31000,
  armCloudRange: { start: 32000, end: 32001 },
  spurCloudRange: { start: 32002, end: 32003 },
};

const v = fieldHeaderValues(input);

describe('fieldHeaderValues', () => {
  it('feeds every named vec4 lane from the input it is documented to carry', () => {
    expect(v.eye).toEqual([11000, 11001, 11002, 13002]);
    expect(v.camRight).toEqual([12000, 12001, 12002, 31000]);
    expect(v.camUp).toEqual([12003, 12004, 12005, 0]);
    expect(v.camFwd).toEqual([12006, 12007, 12008, 0]);
    expect(v.frustum).toEqual([13000, 13001, 13003, 13004]);
    // dustOffset is emissionCount: dust is appended last.
    expect(v.counts).toEqual([EMISSION_COUNT, EMISSION_COUNT, 14001, 14002]);
    expect(v.counts2).toEqual([32002, 16000, 15000, 15001]);
    expect(v.dustExtinction).toEqual([17000, 17001, 17002, 33000]);
    expect(v.dustNoise).toEqual([18000, 18001, 18002, 18003]);
    expect(v.dustSlices).toEqual([19000, 19001, 19002, 33001]);
    expect(v.debugView).toEqual([21000, 21001, 21002, 22000]);
    expect(v.ismMapChannels).toEqual([23000, 23001, 23002, 23003]);
    expect(v.bubbleView).toEqual([21003, 27000, 27001, 27002]);
    expect(v.dustDetail).toEqual([24000, 25000, 25001, 26000]);
    expect(v.dustCarve).toEqual([28000, 28001, 28002, 32003]);
    expect(v.youngStars).toEqual([29000, 29001, 29002, 29003]);
    expect(v.perf).toEqual([33002, 30000, 32000, 32001]);
  });

  it('sets the dust lanes inert when a pass has no dust, rather than leaving them out', () => {
    const {
      dust: _dust,
      hiiTexture: _hiiTexture,
      ismMapSeeding: _ismMapSeeding,
      youngStars: _youngStars,
      starGrainFeatureScale: _starGrainFeatureScale,
      starGrainWarpAmp: _starGrainWarpAmp,
      starGrainLodBias: _starGrainLodBias,
      starGrainFootprintAniso: _starGrainFootprintAniso,
      starGrainMean: _starGrainMean,
      cutFloor: _cutFloor,
      armCloudRange: _armCloudRange,
      spurCloudRange: _spurCloudRange,
      ...noDust
    } = input;
    const inert = fieldHeaderValues(noDust);
    expect(inert.counts[2]).toBe(0);
    expect(inert.counts2[1]).toBe(0);
    expect(inert.dustExtinction).toEqual([0, 0, 0, 0]);
    // tileUnits and contrastExp are 1, not 0: dustMap.wesl divides by the first and raises `pow` to the second.
    expect(inert.dustNoise).toEqual([1, 0, 0, 1]);
    expect(inert.dustSlices).toEqual([0, 0, 0, 0]);
    // .z (hiiTexture contrast) is the neutral 1.
    expect(inert.dustDetail).toEqual([0, 0, 1, 0]);
    // carve 0 is the mandatory identity; sharpness 0.5 and stretch 1 are the identity values.
    expect(inert.dustCarve).toEqual([0, 0.5, 1, 0]);
    expect(inert.bubbleView).toEqual([21003, 0, 0, 0]);
    // contrastGamma/invMeanNorm are a neutral (1, 1): a stray nonzero starsWeight would otherwise pow() toward a black hole.
    expect(inert.youngStars).toEqual([1, 1, 0, 0]);
    // starGrainMean absent packs the neutral 1, not 0.
    expect(inert.perf).toEqual([1, 0, 0, 0]);
    expect(inert.camRight[3]).toBe(0);
  });
});
