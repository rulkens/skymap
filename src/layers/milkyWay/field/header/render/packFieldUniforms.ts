/**
 * Byte-layout contract (comments.md budget exception): matches
 * `milkyWay/field/io.wesl`'s `FieldUniforms` header and `comps` storage array
 * byte-for-byte. THAT FILE'S HEADER IS THE OFFSET AUTHORITY; a wrong index
 * here produces no error, just silently garbage uniforms.
 *
 * Two packers because the two change at different rates: the header every
 * frame, the components only when a mixture changes. `comps` is a storage
 * array, so background extras can outgrow a uniform's 64 KiB ceiling.
 */

import type { GalaxyFieldComponent } from '../../mixture/@types/GalaxyFieldComponent';
import type { FieldDust } from '../../dust/@types/FieldDust';
import type { FieldHeaderInput } from '../@types/FieldHeaderInput';
import type { HiiTextureLanes } from '../@types/HiiTextureLanes';
import type { IsmMapSeedingLanes } from '../@types/IsmMapSeedingLanes';
import type { YoungStarsLanes } from '../@types/YoungStarsLanes';

/** Float count of `io.wesl`'s `FieldUniforms` header: 17 vec4. */
export const FIELD_HEADER_FLOATS = 68;

/** Byte size of the header struct, for `createBuffer`. */
export const FIELD_HEADER_BUFFER_SIZE = FIELD_HEADER_FLOATS * 4;

/** Floats per `comps` entry: four vec4 (`records.wesl`'s `FieldComponentRec`). */
export const FIELD_COMPONENT_FLOATS = 16;

/**
 * "This pass has no dust", as a VALUE rather than a skipped write — see the
 * pack below for why skipping is a stale-bytes bug. `tileUnits` and
 * `contrastExp` are 1, not 0: dustMap.wesl divides by the first and raises
 * `pow` to the second.
 */
const INERT_DUST: FieldDust = {
  count: 0,
  extinctionRgb: [0, 0, 0],
  noise: { tileUnits: 1, amplitude: 0, cloudOffset: 0, contrastExp: 1 },
  // `carve: 0` is the mandatory identity (dustMap.wesl branches out); the
  // other two lanes are then unread.
  carve: { carve: 0, sharpness: 0.5, stretch: 1 },
  slices: { t1: 0, t2: 0, t3: 0 },
  mapHeightPx: 0,
  detail: 0,
};

/** "This pass draws no HII texture": scale 0 lets the HII fragments skip the noise sample on a uniform branch, and contrast is then never read. */
const NO_HII_TEXTURE: HiiTextureLanes = { scale: 0, contrast: 1 };

/** "This pass has no seeding overlay". `cap: 0` matches `dustPlacementCap`'s own "0 = uncapped". */
const INERT_ISM_MAP_SEEDING: IsmMapSeedingLanes = { weight: 0, cap: 0, globalMean: 0 };

/**
 * "This pass draws no young-stars chain". `contrastGamma`/`invMeanNorm` are a
 * neutral 1, not 0: the young fragments' `pow`/multiply would turn a stray
 * nonzero `starsWeight` into a black hole. The fade lanes are 0,
 * hiiSplat/shadeCommon.wesl's "fade disabled" value (`hiiNearFade`).
 */
const NO_YOUNG_STARS: YoungStarsLanes = {
  contrastGamma: 1,
  invMeanNorm: 1,
  nearFadeStart: 0,
  nearFadeEnd: 0,
};

/**
 * packFieldHeaderUniforms — one `FIELD_HEADER_BUFFER_SIZE`-byte `FieldUniforms` header, every lane
 * written every call. `dst` is a per-frame scratch shared across headers
 * (`createGalaxyFieldRenderer.ts`'s `fieldData`/`hiiData`), so a lane left unwritten
 * silently ships the previous pass's bytes to the GPU — which is why an
 * absent `dust` falls back to `INERT_DUST` instead of skipping its writes.
 */
export function packFieldHeaderUniforms(input: FieldHeaderInput, dst?: Float32Array): Float32Array {
  const {
    camera: cam,
    exposure,
    emissionCount,
    primaryCount,
    targetSizePx,
    debugViews,
    galaxyWeight,
    ismMapChannels,
  } = input;
  const dust = input.dust ?? INERT_DUST;
  const hiiTexture = input.hiiTexture ?? NO_HII_TEXTURE;
  const ismMapSeeding = input.ismMapSeeding ?? INERT_ISM_MAP_SEEDING;
  const youngStars = input.youngStars ?? NO_YOUNG_STARS;
  const out = dst ?? new Float32Array(FIELD_HEADER_FLOATS);

  // eye 0..3 = (eye xyz, exposure).
  out[0] = cam.eye[0];
  out[1] = cam.eye[1];
  out[2] = cam.eye[2];
  out[3] = exposure;

  // camRight 4..7 (its free w lane carries cutFloor), camUp 8..11, camFwd 12..15.
  out[4] = cam.right[0];
  out[5] = cam.right[1];
  out[6] = cam.right[2];
  out[7] = input.cutFloor ?? 0;
  out[8] = cam.up[0];
  out[9] = cam.up[1];
  out[10] = cam.up[2];
  out[11] = 0;
  out[12] = cam.fwd[0];
  out[13] = cam.fwd[1];
  out[14] = cam.fwd[2];
  out[15] = 0;

  // frustum 16..19 = (tanLeft, tanRight, tanDown, tanUp).
  out[16] = cam.frustum.tanLeft;
  out[17] = cam.frustum.tanRight;
  out[18] = cam.frustum.tanDown;
  out[19] = cam.frustum.tanUp;

  // counts 20..23 = (emissionCount, dustOffset, dustCount, primaryCount).
  // dustOffset is not an input: dust is always appended AFTER every emission
  // component, so the slice starts exactly at `emissionCount` (io.wesl).
  out[20] = emissionCount;
  out[21] = emissionCount;
  out[22] = dust.count;
  out[23] = primaryCount;

  // counts2 24..27 = (spurCloudStart, dustMapHeightPx, targetWidthPx, targetHeightPx).
  out[24] = input.spurCloudRange?.start ?? 0;
  out[25] = dust.mapHeightPx;
  out[26] = targetSizePx[0];
  out[27] = targetSizePx[1];

  // dustExtinction 28..31 = (A_lambda/A_V per channel, starGrainLodBias).
  out[28] = dust.extinctionRgb[0];
  out[29] = dust.extinctionRgb[1];
  out[30] = dust.extinctionRgb[2];
  out[31] = input.starGrainLodBias ?? 0;

  // dustNoise 32..35 = (tileUnits, amplitude, cloudOffset, contrastExp).
  out[32] = dust.noise.tileUnits;
  out[33] = dust.noise.amplitude;
  out[34] = dust.noise.cloudOffset;
  out[35] = dust.noise.contrastExp;

  // dustSlices 36..39 = (t1, t2, t3, starGrainFootprintAniso).
  out[36] = dust.slices.t1;
  out[37] = dust.slices.t2;
  out[38] = dust.slices.t3;
  out[39] = input.starGrainFootprintAniso ?? 0;

  // debugView 40..43 = (dust, ismMap, orientation, galaxyWeight). Hand-written
  // lane by lane, NOT iterated over `debugViews`: a loop would hang a GPU byte
  // layout on JS object key order, so reordering two `DEBUG_VIEWS` rows would
  // silently swap orientation with bubble.
  out[40] = debugViews.dust;
  out[41] = debugViews.ismMap;
  out[42] = debugViews.orientation;
  out[43] = galaxyWeight;

  // ismMapChannels 44..47 = (gasWeight, recentSfWeight, activityWeight, dustWeight).
  out[44] = ismMapChannels.gasWeight;
  out[45] = ismMapChannels.starsWeight;
  out[46] = ismMapChannels.activityWeight;
  out[47] = ismMapChannels.dustWeight;

  // bubbleView 48..51 = (intensity, ismMapSeedingWeight, ismMapSeedingCap,
  // ismMapSeedingGlobalMean). .yzw are ismMapPresent.wesl's seeding view.
  out[48] = debugViews.bubble;
  out[49] = ismMapSeeding.weight;
  out[50] = ismMapSeeding.cap;
  out[51] = ismMapSeeding.globalMean;

  // dustDetail 52..55 = (strength, hiiTextureScale, hiiTextureContrast,
  // starGrainFeatureScale). .yzw are the HII tier's lanes.
  out[52] = dust.detail;
  out[53] = hiiTexture.scale;
  out[54] = hiiTexture.contrast;
  out[55] = input.starGrainFeatureScale ?? 0;

  // dustCarve 56..59 = (carve, sharpness, stretch, spurCloudEnd).
  out[56] = dust.carve.carve;
  out[57] = dust.carve.sharpness;
  out[58] = dust.carve.stretch;
  out[59] = input.spurCloudRange?.end ?? 0;

  // youngStars 60..63 = (contrastGamma, invMeanNorm, nearFadeStart, nearFadeEnd).
  out[60] = youngStars.contrastGamma;
  out[61] = youngStars.invMeanNorm;
  out[62] = youngStars.nearFadeStart ?? 0;
  out[63] = youngStars.nearFadeEnd ?? 0;

  // perf 64..67 = (starGrainMean, starGrainWarpAmp, armCloudStart, armCloudEnd).
  out[64] = input.starGrainMean ?? 1;
  out[65] = input.starGrainWarpAmp ?? 0;
  out[66] = input.armCloudRange?.start ?? 0;
  out[67] = input.armCloudRange?.end ?? 0;

  return out;
}

/**
 * packFieldComponents — one flat list of components (the central galaxy's
 * emission, every extra's already in world space, then the central galaxy's
 * dust last) into the storage buffer's bytes. No tail to zero: bytes past
 * `mixture.length` are never read, even when the grown-never-shrunk GPUBuffer
 * is larger.
 *
 * The byte order below is a MIRROR, not the authority: `records.wesl`'s
 * `FieldComponentRec` is the layout SSoT, checked against this function by
 * `records.parity.test.ts`.
 */
export function packFieldComponents(
  mixture: readonly GalaxyFieldComponent[],
  dst?: Float32Array,
): Float32Array {
  const out = dst ?? new Float32Array(FIELD_COMPONENT_FLOATS * mixture.length);
  for (let i = 0; i < mixture.length; i++) {
    const c = mixture[i]!;
    const base = FIELD_COMPONENT_FLOATS * i;
    out[base] = c.invCovDiagonal[0];
    out[base + 1] = c.invCovDiagonal[1];
    out[base + 2] = c.invCovDiagonal[2];
    out[base + 3] = c.amplitude;
    out[base + 4] = c.invCovOffDiagonal[0];
    out[base + 5] = c.invCovOffDiagonal[1];
    out[base + 6] = c.invCovOffDiagonal[2];
    out[base + 7] = c.boundRadius;
    out[base + 8] = c.color[0];
    out[base + 9] = c.color[1];
    out[base + 10] = c.color[2];
    out[base + 11] = c.textureWeight ?? 0;
    out[base + 12] = c.center[0];
    out[base + 13] = c.center[1];
    out[base + 14] = c.center[2];
    out[base + 15] = c.starsWeight ?? 0;
  }
  return out;
}
