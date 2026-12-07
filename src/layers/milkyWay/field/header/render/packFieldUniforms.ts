/**
 * Byte-layout contract (comments.md budget exception): matches
 * `milkyWay/field/io.wesl`'s `FieldUniforms` header and `comps` storage array
 * byte-for-byte. THAT FILE'S HEADER IS THE OFFSET AUTHORITY; a wrong index
 * here produces no error, just silently garbage uniforms.
 *
 * packFieldUniforms — the packers for the analytic Milky Way field pass.
 *
 * Two packers, not one, because the header and the components change at
 * different rates: `packFieldHeaderUniforms` runs every frame (its
 * `exposure` lane tracks the per-frame visibility fade), while
 * `packFieldComponents` only needs to run when a mixture actually changes —
 * a galaxy (re)generated, an extra set replaced, or the field tuning
 * dragged. A single packed buffer would force repacking every background
 * galaxy's Gaussians every frame for no reader, and would cap `comps` around
 * ~1000 components (~3 galaxies' worth) at a 64 KiB uniform limit; `comps` is
 * instead a read-only storage array with no such ceiling, so N background
 * extras can outgrow it (`createGalaxyFieldRenderer.ts`'s `fieldComps` sizes
 * and grows the backing GPUBuffer; `GALAXY_FIELD_MAX_COMPONENTS` remains only
 * the PER-GALAXY cap `buildGalaxyFieldMixture` enforces).
 *
 * ## Why a camera BASIS and not an inverse view-projection
 *
 * The shader needs a ray per fragment, and `FieldView` already hands this
 * packer the basis and the four frustum tangents in the galaxy frame, so the
 * ray is `right·t.x + up·t.y + fwd` with no matrix inverse and no
 * [0,1]-vs-[-1,1] depth bookkeeping. The frustum carries the lens shift (the
 * engine slides the window to keep the galaxy centred in the panel-free part
 * of the canvas); dropping it would slide the analytic field against the
 * sprites whenever a side panel opens.
 */

import type { GalaxyFieldComponent } from '../../mixture/@types/GalaxyFieldComponent';
import type { FieldDust } from '../../dust/@types/FieldDust';
import type { FieldHeaderInput } from '../@types/FieldHeaderInput';
import type { HiiTextureLanes } from '../@types/HiiTextureLanes';
import type { IsmMapSeedingLanes } from '../@types/IsmMapSeedingLanes';
import type { YoungStarsLanes } from '../@types/YoungStarsLanes';

/** Float count of `io.wesl`'s `FieldUniforms` header — 17 vec4, camera + frustum + counts + counts2 + dustExtinction + dustNoise + dustSlices + debugView + ismMapChannels + bubbleView + dustDetail + dustCarve + youngStars + perf. */
export const FIELD_HEADER_FLOATS = 68;

/** Byte size of the header struct, for `createBuffer`. */
export const FIELD_HEADER_BUFFER_SIZE = FIELD_HEADER_FLOATS * 4;

/** Floats per `comps` entry — four vec4, as `io.wesl`'s layout comment documents. */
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
  // other two lanes are unread in that case, but named at their own
  // identity values rather than 0 so a future reader never has to ask.
  carve: { carve: 0, sharpness: 0.5, stretch: 1 },
  slices: { t1: 0, t2: 0, t3: 0 },
  mapHeightPx: 0,
  // A pass with no dust has nothing for the map to modulate.
  detail: 0,
};

/**
 * "This pass draws no HII texture" — scale 0 is what lets hiiSplat's
 * per-tier fragments (youngFragment.wesl/erosionFragment.wesl/
 * extrasFragment.wesl) skip the noise sample on a uniform branch (see
 * `FieldHeaderInput`'s `hiiTexture` doc); contrast 1 is inert but never
 * read while scale gates the branch closed.
 */
const NO_HII_TEXTURE: HiiTextureLanes = { scale: 0, contrast: 1 };

/** "This pass has no seeding overlay" — the HII header packs this; only the field header (ismMapPresent.wesl's own bind group) ever passes real lanes. `cap: 0` matches `dustPlacementCap`'s own "0 = uncapped" default. */
const INERT_ISM_MAP_SEEDING: IsmMapSeedingLanes = { weight: 0, cap: 0, globalMean: 0 };

/**
 * "This pass draws no young-stars chain" — `contrastGamma`/`invMeanNorm` are
 * neutral (not zero), since hiiSplat/youngFragment.wesl's (and
 * extrasFragment.wesl's young branch) `pow`/multiply would otherwise turn
 * a stray nonzero `starsWeight` into a black hole rather than a no-op; only
 * the HII header ever passes real lanes (`model.youngStars`).
 * `nearFadeStart`/`nearFadeEnd` are 0/0 instead — the field draw's own gate
 * (`u.dustDetail.y > 0.0`) already keeps this pass's fade branch closed, but
 * 0 is also hiiSplat/shadeCommon.wesl's own "fade disabled" guard value
 * (`hiiNearFade`, mirrored in hiiSplat/vertex.wesl's own gate), so a stray
 * read degrades to no-op rather than a bogus window.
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
  // spurCloudStart pairs with dustCarve.w (spurCloudEnd) below — Task 15's
  // consume-time renorm gate, absent packs an empty (0,0) range.
  out[24] = input.spurCloudRange?.start ?? 0;
  out[25] = dust.mapHeightPx;
  out[26] = targetSizePx[0];
  out[27] = targetSizePx[1];

  // dustExtinction 28..31 = (A_lambda/A_V per channel, unused).
  out[28] = dust.extinctionRgb[0];
  out[29] = dust.extinctionRgb[1];
  out[30] = dust.extinctionRgb[2];
  out[31] = 0;

  // dustNoise 32..35 = (tileUnits, amplitude, cloudOffset, contrastExp).
  out[32] = dust.noise.tileUnits;
  out[33] = dust.noise.amplitude;
  out[34] = dust.noise.cloudOffset;
  out[35] = dust.noise.contrastExp;

  // dustSlices 36..39 = (t1, t2, t3, dustCutFloor).
  out[36] = dust.slices.t1;
  out[37] = dust.slices.t2;
  out[38] = dust.slices.t3;
  out[39] = input.dustCutFloor ?? 0;

  // debugView 40..43 = (dust, ismMap, orientation, galaxyWeight). Hand-written
  // lane by lane, NOT iterated over `debugViews`: a loop would hang a GPU byte
  // layout on JS object key order, so reordering two `DEBUG_VIEWS` rows would
  // silently swap orientation with bubble. The four views do NOT share one
  // vec4 — .w is the galaxy weight, so `bubble` gets a vec4 of its own below.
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
  // ismMapSeedingGlobalMean). .y/.z/.w ride bubbleView's free lanes for the
  // same reason dustDetail's .yz do (io.wesl's doc) — ismMapPresent.wesl's
  // "seeding" debug view. .z carries the placement CAP (`ismMapSeeding.cap`),
  // .w the mean of the map's own per-ring dust means
  // (`arrayMean(ismMapRingMeans(...))`, the tool's `createGalaxyModel.ts`
  // `ismMapSeedingView` getter) — the divisor of the radial-envelope term
  // both sides of the CDF density share. Per-RING, not one flat map-wide
  // mean, is what keeps the cap from also flattening the radial profile (see
  // io.wesl's own doc and dustParticleCloud.ts's placement comment). The
  // per-ring means themselves ride a separate storage buffer
  // (createIsmMapOutput.ts's ringMeansBuffer/writeRingMeans) — 512 floats has
  // no home in a vec4.
  out[48] = debugViews.bubble;
  out[49] = ismMapSeeding.weight;
  out[50] = ismMapSeeding.cap;
  out[51] = ismMapSeeding.globalMean;

  // dustDetail 52..55 = (strength, hiiTextureScale, hiiTextureContrast,
  // starGrainFeatureScale). .y/.z are unrelated to S4's own strength lane —
  // they ride this vec4's two free lanes for the HII tier's tier-global
  // texture modulation (io.wesl's dustDetail doc); NO_HII_TEXTURE's scale 0
  // is what lets hiiSplat's per-tier fragments (youngFragment.wesl/
  // erosionFragment.wesl/extrasFragment.wesl) skip the noise sample on a
  // uniform branch for every pass but the HII one. .w is `starGrainFeatureScale` (io.wesl's
  // own doc) — absent packs 0, harmless for the same reason NO_HII_TEXTURE's
  // scale 0 is: a pass whose components never carry a nonzero textureWeight
  // never reaches starGrainTerm.
  out[52] = dust.detail;
  out[53] = hiiTexture.scale;
  out[54] = hiiTexture.contrast;
  out[55] = input.starGrainFeatureScale ?? 0;

  // dustCarve 56..59 = (carve, sharpness, stretch, spurCloudEnd). S5 (io.wesl's
  // own doc) — carve <= 0 is dustMap.wesl's mandatory identity branch, so the
  // other two S5 lanes are inert-but-harmless whenever `dust` is `INERT_DUST`.
  // .w pairs with counts2.x (spurCloudStart) above — Task 15's own free lane.
  out[56] = dust.carve.carve;
  out[57] = dust.carve.sharpness;
  out[58] = dust.carve.stretch;
  out[59] = input.spurCloudRange?.end ?? 0;

  // youngStars 60..63 = (contrastGamma, invMeanNorm, nearFadeStart,
  // nearFadeEnd). Only the HII header ever passes real values (`youngStars`'s
  // own doc) — the field header's `NO_YOUNG_STARS` default is neutral (1, 1)
  // for the first two lanes, since hiiSplat/youngFragment.wesl's fs (and
  // extrasFragment.wesl's young branch) only ever reaches them
  // behind `g3.w > 0.0`, a gate the field draw's own components never open;
  // the fade lanes default to 0 (`?? 0`), hiiSplat/shadeCommon.wesl's own
  // "disabled" value (`hiiNearFade`).
  out[60] = youngStars.contrastGamma;
  out[61] = youngStars.invMeanNorm;
  out[62] = youngStars.nearFadeStart ?? 0;
  out[63] = youngStars.nearFadeEnd ?? 0;

  // perf 64..67 = (quadCapNdc, starGrainWarpAmp, armCloudStart, armCloudEnd).
  // .x/.y follow the same "only the HII header ever passes a real value"
  // idiom (`FieldHeaderInput`'s own doc) — absent packs 0, each lane's own
  // consumer guard value (`splatSilhouette.wesl`'s cap disabled, `starGrain.
  // wesl`'s zero-amplitude no-op). .zw are the INVERSE asymmetry — Task 15's
  // arm-cloud renorm gate, real only on the FIELD header, absent packs an
  // empty (0,0) range.
  out[64] = input.quadCapNdc ?? 0;
  out[65] = input.starGrainWarpAmp ?? 0;
  out[66] = input.armCloudRange?.start ?? 0;
  out[67] = input.armCloudRange?.end ?? 0;

  return out;
}

/**
 * packFieldComponents — one galaxy-agnostic flat list of components (the
 * caller concatenates the central galaxy's emission mixture, every extra's
 * — already transformed into world space, see `transformGalaxyFieldComponent.ts`
 * — then the central galaxy's dust mixture last) into the storage buffer's
 * bytes. There is no tail to zero: bytes past
 * `mixture.length` are never read even when the backing GPUBuffer's capacity
 * (grown, never shrunk) is larger. `fieldSplatPipe`'s draw instances
 * `emissionCount` quads, NOT `mixture.length` — dust components ride this
 * same buffer but are drawn by their own separate pass instead
 * (`dustMapPipe`'s `dustMap/vertex.wesl`+`dustMap/fragment.wesl`, instanced
 * over `dust.count`; see `createGalaxyFieldRenderer`'s dust-column map pipeline).
 *
 * The byte order below is a MIRROR, not the authority: `records.wesl`'s
 * `FieldComponentRec` is the layout SSoT (`comps: array<FieldComponentRec>`,
 * `io.wesl`), checked against this function by `records.parity.test.ts`.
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
    // textureWeight (io.wesl's comps doc) — 0 (untouched) for every producer
    // except buildHiiShellsAndYoungWithSegments.ts's pushes.
    out[base + 11] = c.textureWeight ?? 0;
    out[base + 12] = c.center[0];
    out[base + 13] = c.center[1];
    out[base + 14] = c.center[2];
    // starsWeight (io.wesl's comps doc) — 0 (untouched) for every producer
    // except youngStarChain.ts's pushes.
    out[base + 15] = c.starsWeight ?? 0;
  }
  return out;
}
