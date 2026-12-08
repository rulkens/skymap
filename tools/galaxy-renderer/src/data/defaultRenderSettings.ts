/**
 * DEFAULT_RENDER_SETTINGS — the tool's boot compositing knobs. Every knob the
 * app also has is seeded from the app's OWN default constant, never a
 * hand-copied number, so a look tuned here transfers. The three tool-only
 * knobs (`saturation`, `vignette`, `gammaEncode`) default to IDENTITY, where
 * the engine skips the `grade.wesl` trailer. `starIntensity` seeds from the
 * Milky Way tuning's `exposure` (the star sprite's emission factor), NOT
 * `DEFAULT_EXPOSURE` (the post-chain multiplier). The fade block is the one
 * deliberate break from app parity.
 */

import type { RenderSettings } from '../../@types/engine/RenderSettings';
import {
  DEFAULT_BLOOM_STRENGTH,
  DEFAULT_BLOOM_THRESHOLD,
  DEFAULT_EXPOSURE,
  DEFAULT_TONE_MAP_CURVE,
} from '../../../../src/data/defaults';
import {
  MILKY_WAY_FADE_FULL_PX,
  MILKY_WAY_FADE_GONE_PX,
  MILKY_WAY_CLOUD_TUNING_DEFAULTS,
} from '../../../../src/services/engine/galaxyGenerator/v1/milkyWayCalibration';
import { FIELD_CALIBRATION } from '../../../../src/layers/milkyWay/field/data/fieldCalibration';

export const DEFAULT_RENDER_SETTINGS: RenderSettings = {
  exposure: DEFAULT_EXPOSURE,
  bloom: DEFAULT_BLOOM_STRENGTH,
  bloomThreshold: DEFAULT_BLOOM_THRESHOLD,
  saturation: 1,
  vignette: 0,
  gammaEncode: false,
  tonemap: DEFAULT_TONE_MAP_CURVE,
  sizeScale: MILKY_WAY_CLOUD_TUNING_DEFAULTS.starSizeScale,
  starIntensity: MILKY_WAY_CLOUD_TUNING_DEFAULTS.exposure,
  starPxMin: MILKY_WAY_CLOUD_TUNING_DEFAULTS.starPxMin,
  starPxMax: MILKY_WAY_CLOUD_TUNING_DEFAULTS.starPxMax,
  softness: MILKY_WAY_CLOUD_TUNING_DEFAULTS.softness,
  aggregateDivisor: MILKY_WAY_CLOUD_TUNING_DEFAULTS.aggregateDivisor,
  // The analytic field's rows: the shared calibration row, which carries
  // each value's reasoning.
  fieldDivisor: FIELD_CALIBRATION.divisors.field,
  dustDivisor: FIELD_CALIBRATION.divisors.dustMap,
  extrasDivisor: FIELD_CALIBRATION.divisors.extras,
  shellsDivisor: FIELD_CALIBRATION.divisors.shells,
  youngDivisor: FIELD_CALIBRATION.divisors.young,
  digDivisor: FIELD_CALIBRATION.divisors.dig,
  hiiNearFadeStart: FIELD_CALIBRATION.render.hiiNearFadeStart,
  hiiNearFadeEnd: FIELD_CALIBRATION.render.hiiNearFadeEnd,
  starGrainFeatureScaleNear: FIELD_CALIBRATION.render.starGrainFeatureScaleNear,
  starGrainFeatureScaleFar: FIELD_CALIBRATION.render.starGrainFeatureScaleFar,
  starGrainWarpAmp: FIELD_CALIBRATION.render.starGrainWarpAmp,
  starGrainLodBias: FIELD_CALIBRATION.render.starGrainLodBias,
  starGrainFootprintAniso: FIELD_CALIBRATION.render.starGrainFootprintAniso,
  starGrainMean: FIELD_CALIBRATION.render.starGrainMean,
  cutFloor: FIELD_CALIBRATION.render.cutFloor,
  youngDiscFadeGone: FIELD_CALIBRATION.render.youngDiscFadeGone,
  youngDiscFadeFull: FIELD_CALIBRATION.render.youngDiscFadeFull,
  orientationSigmaDerivTexels: FIELD_CALIBRATION.render.orientationSigmaDerivTexels,
  orientationSigmaIntegTexels: FIELD_CALIBRATION.render.orientationSigmaIntegTexels,
  analyticExposure: FIELD_CALIBRATION.exposure,
  // The legacy star bag is OFF at boot: an unattenuated sprite field in front
  // of the dust map misreads what the dust is doing. Gates the STAR draws
  // only; the legacy sprite DUST is `legacyDustEnabled` below.
  spriteField: false,
  analyticField: true,
  // 0 at boot: the JWST view crossfades in a debug presentation of the dust
  // map, which is not the default look.
  dustViewIntensity: 0,
  ismMapViewIntensity: 0,
  // Also the pass-chain gate: it only (re-)dispatches while this is above 0
  // (the field host's `orientationViewWanted`).
  orientationViewIntensity: 0,
  // All four at 1, the identity.
  ismMapGasWeight: 1,
  ismMapStarsWeight: 1,
  ismMapActivityWeight: 1,
  ismMapDustWeight: 1,
  // 0, unlike the raw-channel weights above: a composite overlay's identity
  // is dark (`RenderSettings.ismMapSeedingViewWeight`).
  ismMapSeedingViewWeight: 0,
  // Also the pass gate: the placement rebuild only runs while this is above 0
  // (createGalaxyModel.ts's rebuildBubblePlacements).
  bubbleViewIntensity: 0,
  legacyDustEnabled: false,
  dustCloudEnabled: true,
  // ON at boot, which costs nothing: at the boot camera both bands read 1. A
  // fade that had to be switched on would leave the tool tuning a regime the
  // app never shows.
  fadeEnabled: true,
  // The one place this file DELIBERATELY breaks app parity. The app keys the
  // approach band on distance from the SUN, so flying to the galactic centre
  // leaves the camera ~8 kpc out and the band never closes. Anchored at the
  // centre and widened to span the whole approach (full at 10 u, gone at the
  // centre itself). The `sun` option reproduces the app's behaviour.
  fadeAnchor: 'galacticCentre',
  fadeApproachFullAt: 10,
  fadeApproachGoneAt: 0,
  fadeFullPx: MILKY_WAY_FADE_FULL_PX,
  fadeGonePx: MILKY_WAY_FADE_GONE_PX,
};
