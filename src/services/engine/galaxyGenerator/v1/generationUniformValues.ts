import { carveDustLayout } from './carveDustLayout';
import { carveStarLayout } from './carveStarLayout';
import { CATEGORY_CODE } from './categoryCode.constants';
import { grainScale } from './grainScale';
import { generationArrayCount } from '../shared/generationArrayCount';
import type { ExtraGalaxySpec } from '../../../../@types/galaxy/ExtraGalaxySpec';
import type { GalaxyDescription } from '../../../../@types/galaxy/GalaxyDescription';
import type { GalaxyParams } from '../../../../@types/galaxy/GalaxyParams';
import type { PopulationRange } from '../../../../@types/galaxy/PopulationRange';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { StarBudget } from '../../../../@types/galaxy/StarBudget';

/**
 * A sprite's base half-extent as a fraction of `outerRadius`, before the grain
 * scale. Sized against the sprite bag, so it is derived here from the
 * `StarBudget` — `GalaxyDescription` carries no sprite quantity at all.
 */
const SPRITE_HALF_EXTENT_PER_RADIUS = 0.016;

/** vec4s per arm in `armTable` (16 floats: asymmetry + clump + wave lanes). */
const ARM_VEC4S = 4;

/** `count` vec4s from `items`, the rest zero: a stale slot from the last galaxy must not survive in the shared scratch. */
function vec4s<T>(count: number, items: readonly T[], at: (item: T) => Vec4): Vec4[] {
  return Array.from(
    { length: count },
    (_, i): Vec4 => (i < items.length ? at(items[i]!) : [0, 0, 0, 0]),
  );
}

function rangeVec4(r: PopulationRange): Vec4 {
  return [r.start, r.iterations, r.stride, r.popId];
}

function armLanes(arm: GalaxyDescription['arms'][number]): number[] {
  return [
    ...[arm.phase, arm.pitch, arm.weight, arm.fadeRadius],
    ...[arm.meanderAmp, arm.meanderFreq, arm.meanderPhase, arm.age],
    ...[arm.clumpF1, arm.clumpP1, arm.clumpF2, arm.clumpP2],
    ...[arm.waveF1, arm.waveP1, arm.waveF2, arm.waveP2],
  ];
}

/**
 * The named values of one `GenUniforms` (`GENERATION_UNIFORMS`), from a
 * `GalaxyDescription`, the carved star/dust layouts and v1's own sprite knobs; the caller writes
 * them with `writeUniformBuffer`. It draws nothing: every shared quantity a serial RNG produced
 * arrives in the description. The shaders draw the per-STAR values from a stateless hash.
 */
export function generationUniformValues(
  description: GalaxyDescription,
  /** v1-only knobs the description deliberately does not carry: dust ring/noise, globulars, extraScale. */
  params: GalaxyParams,
  budget: StarBudget,
  extra: ExtraGalaxySpec | null,
) {
  const { category, outerRadius, arms } = description;
  const starLayout = carveStarLayout(category, params, budget);
  const dustLayout = carveDustLayout(category, params, budget);
  const legacy = params.legacy;
  const grain = grainScale(budget.totalStars);
  const hii = description.hiiPalette;
  const pos = extra?.pos ?? [0, 0, 0];
  const rotY = extra?.rotY ?? 0;
  const tiltX = extra?.tiltX ?? 0;

  const armTable: Vec4[] = [];
  for (let i = 0; i < generationArrayCount('armTable') / ARM_VEC4S; i++) {
    const lanes = i < arms.length ? armLanes(arms[i]!) : new Array<number>(4 * ARM_VEC4S).fill(0);
    for (let q = 0; q < ARM_VEC4S; q++) armTable.push(lanes.slice(q * 4, q * 4 + 4) as Vec4);
  }

  return {
    outerRadius,
    diskScaleLen: description.diskScaleLen,
    bulgeRadius: description.bulgeRadius,
    diskHeight: description.diskHeight,
    grainScale: grain,
    starSize: SPRITE_HALF_EXTENT_PER_RADIUS * outerRadius * grain,

    flattening: description.flattening,
    asymmetry: description.asymmetry,
    lopsidedAmp: description.lopsidedAmp,
    lopsidedAngle: description.lopsidedAngle,
    bulgeAxisZ: description.bulgeAxisZ,
    cosBulge: Math.cos(description.bulgeTiltRad),
    sinBulge: Math.sin(description.bulgeTiltRad),
    bulgeConcentration: description.bulgeConcentration,

    barLength: description.barLength,
    cosBar: Math.cos(description.barTiltRad),
    sinBar: Math.sin(description.barTiltRad),

    warpStrength: description.warpStrength,
    warpTwist: description.warpTwist,
    warpStartRadius: description.warpStartRadius,

    // Dust: shape shared with the description, amounts v1's alone.
    dustAmount: legacy?.spriteDust ?? 1,
    dustNoiseAmt: legacy?.dustNoise ?? 0.6,
    noiseFreq: (2.4 * (legacy?.dustNoiseScale ?? 1)) / outerRadius,
    clumpAmount: description.clumpAmount,
    ringRadius: outerRadius * (legacy?.dustRing ?? 0.72),
    ringWidth: outerRadius * (legacy?.dustRingWidth ?? 0.12),
    ringStrength: legacy?.dustRingStrength ?? 0,

    subArmAmount: legacy?.subArms ?? 0,
    waveAmount: description.waveAmount,
    armStartRadius: description.armStartRadius,
    armWidthFactor: description.armWidthFactor,
    armFullRadius: description.armFullRadius,
    armInnerRampW: description.armInnerRampW,
    weightSum: arms.reduce((sum, arm) => sum + arm.weight, 0),

    globularSize: legacy?.globularSize ?? 1,
    globularBright: legacy?.globularBright ?? 0.6,
    youngFraction: description.youngFraction,
    hiiIntensity: legacy?.hii ?? 1,
    irrBarOffset: outerRadius * 0.18,
    extraScale: extra?.scale ?? 1,

    hiiCore: [hii.core[0], hii.core[1], hii.core[2], 0] as Vec4,
    hiiHalo: [hii.halo[0], hii.halo[1], hii.halo[2], 0] as Vec4,
    extraPos: [pos[0], pos[1], pos[2], 0] as Vec4,
    extraRot: [Math.cos(rotY), Math.sin(rotY), Math.cos(tiltX), Math.sin(tiltX)] as Vec4,

    seed: description.seed,
    noiseSeed: (((params.shared.seed ?? 0) | 0) ^ 0x9e3779b9) >>> 0,
    category: CATEGORY_CODE[category],
    numArms: description.numArms,
    starCapacity: starLayout.capacity,
    dustCapacity: dustLayout.capacity,
    starRangeCount: starLayout.ranges.length,
    dustRangeCount: dustLayout.ranges.length,

    armTable,
    clumpCenters: vec4s(
      generationArrayCount('clumpCenters'),
      description.irregularClumpCenters,
      (c) => [c[0], c[1], c[2], 0],
    ),
    cloudCenters: vec4s(
      generationArrayCount('cloudCenters'),
      description.lenticularCloudCenters,
      (c) => [c[0], c[1], c[2], 0],
    ),
    starRanges: vec4s(generationArrayCount('starRanges'), starLayout.ranges, rangeVec4),
    dustRanges: vec4s(generationArrayCount('dustRanges'), dustLayout.ranges, rangeVec4),
  };
}
