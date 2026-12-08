/**
 * Parity guard: `milkyWay/field/io.wesl`'s `FieldUniforms` is the offset
 * authority, and `packFieldHeaderUniforms` writes raw indices into a
 * Float32Array — a wrong index throws nothing, it just ships garbage, and on
 * WebKit a mislaid uniform drops the frame with no error at all. Neither home
 * is restated here: the WESL offsets are computed from the scraped struct,
 * and the TS offsets are OBSERVED by finding unique sentinels in the packed
 * buffer, so reordering either side fails the comparison.
 */
import { describe, expect, it } from 'vitest';

import {
  FIELD_HEADER_FLOATS,
  packFieldHeaderUniforms,
} from '../../../../../../src/layers/milkyWay/field/header/render/packFieldUniforms';
import type { FieldHeaderInput } from '../../../../../../src/layers/milkyWay/field/header/@types/FieldHeaderInput';
import { layoutWgslStruct } from '../../../../../../tools/utils/wgsl/layoutWgslStruct';
import { parseWgslStructFields } from '../../../../../../tools/utils/wgsl/parseWgslStructFields';
import { readShaderSource } from '../../../../../../tools/utils/wgsl/readShaderSource';
import { wgslPrimitiveLayout } from '../../../../../../tools/utils/wgsl/wgslPrimitiveLayout';

const struct = layoutWgslStruct(
  parseWgslStructFields(
    readShaderSource('src/services/gpu/shaders/milkyWay/field/io.wesl'),
    'FieldUniforms',
  ),
  (type) => {
    const p = wgslPrimitiveLayout(type);
    if (!p) throw new Error(`FieldUniforms field type ${type} has no layout entry`);
    return p;
  },
);

/** Byte offset of a `FieldUniforms` member, from the shader. */
function at(member: string): number {
  const offset = struct.offsets.get(member);
  expect(offset, `member ${member} missing from FieldUniforms`).toBeDefined();
  return offset!;
}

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

const packed = packFieldHeaderUniforms(input);

/** Byte offset a sentinel landed at (asserting it landed exactly once). */
function observed(value: number): number {
  const i = packed.indexOf(value);
  expect(i, `sentinel ${value} not found`).toBeGreaterThanOrEqual(0);
  expect(packed.lastIndexOf(value), `sentinel ${value} is not unique`).toBe(i);
  return i * 4;
}

const lane = (byteOffset: number): number => packed[byteOffset / 4]!;

describe('packFieldHeaderUniforms ↔ milkyWay/field/io.wesl FieldUniforms', () => {
  it('packs exactly the struct FieldUniforms declares', () => {
    expect(FIELD_HEADER_FLOATS * 4).toBe(struct.layout.size);
  });

  it('puts every vec4 where the shader declares it', () => {
    expect(observed(11000)).toBe(at('eye'));
    // Exposure rides the eye's free w lane, not a vec4 of its own.
    expect(observed(13002)).toBe(at('eye') + 12);
    expect(observed(12000)).toBe(at('camRight'));
    // cutFloor rides camRight's free w lane.
    expect(observed(31000)).toBe(at('camRight') + 12);
    expect(observed(12003)).toBe(at('camUp'));
    expect(observed(12006)).toBe(at('camFwd'));
    expect(observed(13000)).toBe(at('frustum'));
    expect(observed(13001)).toBe(at('frustum') + 4);
    expect(observed(13003)).toBe(at('frustum') + 8);
    expect(observed(13004)).toBe(at('frustum') + 12);
    expect(struct.offsets.has('params')).toBe(false);
    // counts.x/.y are both emissionCount, so only lanes 2 and 3 are uniquely
    // locatable.
    expect(observed(14001)).toBe(at('counts') + 8);
    expect(observed(14002)).toBe(at('counts') + 12);
    // dustMapHeightPx rides counts2's lane 1.
    expect(observed(16000)).toBe(at('counts2') + 4);
    expect(observed(17000)).toBe(at('dustExtinction'));
    expect(observed(18000)).toBe(at('dustNoise'));
    expect(observed(19000)).toBe(at('dustSlices'));
    expect(observed(21000)).toBe(at('debugView'));
    // debugView.w is the galaxy weight, not a fourth view — which is why the
    // bubble view needs a vec4 of its own.
    expect(observed(22000)).toBe(at('debugView') + 12);
    expect(observed(21003)).toBe(at('bubbleView'));
    // bubbleView.yzw are the seeding view's weight/cap/globalMean, not a
    // fourth debug view.
    expect(observed(27000)).toBe(at('bubbleView') + 4);
    expect(observed(27001)).toBe(at('bubbleView') + 8);
    expect(observed(27002)).toBe(at('bubbleView') + 12);
    expect(observed(23000)).toBe(at('ismMapChannels'));
    expect(observed(23003)).toBe(at('ismMapChannels') + 12);
    expect(observed(24000)).toBe(at('dustDetail'));
    // dustDetail.yzw are the HII tier's lanes: texture scale/contrast, then
    // starGrainFeatureScale.
    expect(observed(25000)).toBe(at('dustDetail') + 4);
    expect(observed(25001)).toBe(at('dustDetail') + 8);
    expect(observed(26000)).toBe(at('dustDetail') + 12);
    expect(observed(28000)).toBe(at('dustCarve'));
    expect(observed(28001)).toBe(at('dustCarve') + 4);
    expect(observed(28002)).toBe(at('dustCarve') + 8);
    expect(observed(29000)).toBe(at('youngStars'));
    expect(observed(29001)).toBe(at('youngStars') + 4);
    expect(observed(29002)).toBe(at('youngStars') + 8);
    expect(observed(29003)).toBe(at('youngStars') + 12);
    // The temporary star-grain knobs ride spare lanes: dustExtinction.w, dustSlices.w, perf.x.
    expect(observed(33000)).toBe(at('dustExtinction') + 12);
    expect(observed(33001)).toBe(at('dustSlices') + 12);
    expect(observed(33002)).toBe(at('perf'));
    // perf.y is starGrainWarpAmp.
    expect(observed(30000)).toBe(at('perf') + 4);
    // The renorm ranges: arm in perf.zw, spur split across counts2.x and dustCarve.w.
    expect(observed(32000)).toBe(at('perf') + 8);
    expect(observed(32001)).toBe(at('perf') + 12);
    expect(observed(32002)).toBe(at('counts2'));
    expect(observed(32003)).toBe(at('dustCarve') + 12);
  });

  it('derives dustOffset as emissionCount, since dust is appended last', () => {
    expect(lane(at('counts') + 4)).toBe(EMISSION_COUNT);
  });

  it('writes the dust lanes inert when a pass has no dust, rather than skipping them', () => {
    // `dst` is a scratch reused across frames and headers, so a skipped write
    // would ship the previous pass's dust to a pass that has none.
    const dst = new Float32Array(FIELD_HEADER_FLOATS).fill(-999);
    // Every optional lane omitted: the one call that pins each default lands
    // without clobbering another in a shared vec4.
    const {
      dust: _omittedDust,
      hiiTexture: _omittedHiiTexture,
      ismMapSeeding: _omittedIsmMapSeeding,
      youngStars: _omittedYoungStars,
      starGrainFeatureScale: _omittedStarGrainFeatureScale,
      starGrainWarpAmp: _omittedStarGrainWarpAmp,
      starGrainLodBias: _omittedStarGrainLodBias,
      starGrainFootprintAniso: _omittedStarGrainFootprintAniso,
      starGrainMean: _omittedStarGrainMean,
      cutFloor: _omittedCutFloor,
      armCloudRange: _omittedArmCloudRange,
      spurCloudRange: _omittedSpurCloudRange,
      ...noDust
    } = input;
    packFieldHeaderUniforms(noDust, dst);
    const four = (byteOffset: number) => [...dst.slice(byteOffset / 4, byteOffset / 4 + 4)];

    expect(dst[at('counts') / 4 + 2]).toBe(0); // dustCount
    expect(dst[at('counts2') / 4 + 1]).toBe(0); // dustMapHeightPx
    expect(four(at('dustExtinction'))).toEqual([0, 0, 0, 0]);
    // tileUnits and contrastExp are 1, not 0: dustMap.wesl divides by the
    // first and raises `pow` to the second.
    expect(four(at('dustNoise'))).toEqual([1, 0, 0, 1]);
    expect(four(at('dustSlices'))).toEqual([0, 0, 0, 0]);
    // .z (hiiTexture contrast) is the neutral 1, not 0.
    expect(four(at('dustDetail'))).toEqual([0, 0, 1, 0]);
    // .x (carve) is the mandatory-identity 0; .y/.z (sharpness/stretch) are
    // INERT_DUST's own identity values, not 0.
    expect(four(at('dustCarve'))).toEqual([0, 0.5, 1, 0]);
    // .x (bubble intensity) is still supplied; the seeding lanes are inert at 0.
    expect(four(at('bubbleView'))).toEqual([21003, 0, 0, 0]);
    // contrastGamma/invMeanNorm are a neutral (1, 1), not (0, 0): a stray
    // nonzero `starsWeight` would otherwise pow() toward a black hole.
    expect(four(at('youngStars'))).toEqual([1, 1, 0, 0]);
    // starGrainMean absent packs the neutral 1, not 0.
    expect(four(at('perf'))).toEqual([1, 0, 0, 0]);
    // `cutFloor` omitted too: 0 is splatCutSq's own "adaptive cut off".
    expect(dst[at('camRight') / 4 + 3]).toBe(0);
  });
});
