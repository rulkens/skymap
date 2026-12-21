import type { FieldDust } from '../../dust/@types/FieldDust';
import type { FieldHeaderInput } from '../@types/FieldHeaderInput';
import type { FieldHeaderValues } from '../@types/FieldHeaderValues';
import type { HiiTextureLanes } from '../@types/HiiTextureLanes';
import type { IsmMapSeedingLanes } from '../@types/IsmMapSeedingLanes';
import type { YoungStarsLanes } from '../@types/YoungStarsLanes';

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
 * One `FieldUniforms` value per pass (`render/uniforms/fieldUniforms.ts` places each lane from
 * the shader's own struct), every lane set every call: an absent `dust` falls back to
 * `INERT_DUST` rather than leaving its lanes out, because a lane left out is a lane the
 * previous pass's bytes would survive in. A vec4's free lanes carry another field (exposure
 * rides `eye.w`, `cutFloor` rides `camRight.w`), so the comments name which.
 */
export function fieldHeaderValues(input: FieldHeaderInput): FieldHeaderValues {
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
  return {
    eye: [cam.eye[0], cam.eye[1], cam.eye[2], exposure],
    camRight: [cam.right[0], cam.right[1], cam.right[2], input.cutFloor ?? 0],
    camUp: [cam.up[0], cam.up[1], cam.up[2], 0],
    camFwd: [cam.fwd[0], cam.fwd[1], cam.fwd[2], 0],
    // Signed tangents; they carry any lens shift.
    frustum: [cam.frustum.tanLeft, cam.frustum.tanRight, cam.frustum.tanDown, cam.frustum.tanUp],
    // Dust is always appended AFTER every emission component, so its slice starts at `emissionCount`.
    counts: [emissionCount, emissionCount, dust.count, primaryCount],
    counts2: [input.spurCloudRange?.start ?? 0, dust.mapHeightPx, targetSizePx[0], targetSizePx[1]],
    // .w is the TEMPORARY starGrainLodBias.
    dustExtinction: [
      dust.extinctionRgb[0],
      dust.extinctionRgb[1],
      dust.extinctionRgb[2],
      input.starGrainLodBias ?? 0,
    ],
    dustNoise: [
      dust.noise.tileUnits,
      dust.noise.amplitude,
      dust.noise.cloudOffset,
      dust.noise.contrastExp,
    ],
    // .w is the TEMPORARY starGrainFootprintAniso.
    dustSlices: [
      dust.slices.t1,
      dust.slices.t2,
      dust.slices.t3,
      input.starGrainFootprintAniso ?? 0,
    ],
    // Named lane by lane, NOT iterated over `debugViews`: a loop would hang the GPU layout on
    // JS object key order.
    debugView: [debugViews.dust, debugViews.ismMap, debugViews.orientation, galaxyWeight],
    ismMapChannels: [
      ismMapChannels.gasWeight,
      ismMapChannels.starsWeight,
      ismMapChannels.activityWeight,
      ismMapChannels.dustWeight,
    ],
    // .yzw are ismMapPresent.wesl's seeding view.
    bubbleView: [
      debugViews.bubble,
      ismMapSeeding.weight,
      ismMapSeeding.cap,
      ismMapSeeding.globalMean,
    ],
    // .yzw are the HII tier's lanes.
    dustDetail: [
      dust.detail,
      hiiTexture.scale,
      hiiTexture.contrast,
      input.starGrainFeatureScale ?? 0,
    ],
    dustCarve: [
      dust.carve.carve,
      dust.carve.sharpness,
      dust.carve.stretch,
      input.spurCloudRange?.end ?? 0,
    ],
    youngStars: [
      youngStars.contrastGamma,
      youngStars.invMeanNorm,
      youngStars.nearFadeStart ?? 0,
      youngStars.nearFadeEnd ?? 0,
    ],
    // .x is the TEMPORARY starGrainMean; absent is the neutral 1, not 0.
    perf: [
      input.starGrainMean ?? 1,
      input.starGrainWarpAmp ?? 0,
      input.armCloudRange?.start ?? 0,
      input.armCloudRange?.end ?? 0,
    ],
  };
}
