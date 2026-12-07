/**
 * DEFAULT_RENDER_SETTINGS — the tool's boot compositing knobs.
 *
 * Every knob the app also has is seeded from the app's OWN default constant
 * rather than a hand-copied number, so the tool's out-of-the-box image is the
 * app's image and a retune in `src/data/defaults.ts` follows automatically.
 * That is the point of the tool: a look tuned here has to transfer.
 *
 * The three knobs with no app counterpart — `saturation`, `vignette`,
 * `gammaEncode` — default to IDENTITY. They drive the tool-only `grade.wesl`
 * trailer, which the engine skips entirely while all three are at identity, so
 * the default pass chain is the app's pass chain exactly. They stay available
 * because matching a piece of reference astrophotography sometimes wants them;
 * moving one is then a visible, deliberate departure from app parity.
 *
 * The star-pass block is the whole of `MILKY_WAY_CLOUD_TUNING_DEFAULTS`
 * (`src/services/engine/galaxyGenerator/v1/milkyWayCalibration.ts`) minus two knobs that live
 * elsewhere: `lodApparent`, which lives in `DEFAULT_LOD_SETTINGS` instead, and
 * `starCount`, which feeds generation rather than compositing and so lives on
 * `DEFAULT_GALAXY_PARAMS` (the re-exported `MILKY_WAY_GALAXY_PARAMS`) instead.
 * Since the tool's boot state became the app's actual Milky Way
 * (`defaultGalaxyParams.ts`) and its star path became the app's star path
 * (the shared `milkyWay/sprites/` shaders, the reduced-resolution star target),
 * those are not merely similar knobs — they are the same knobs, so every one
 * is seeded rather than hand-copied.
 *
 * `starIntensity` is seeded from `MILKY_WAY_CLOUD_TUNING_DEFAULTS.exposure`, which is
 * a DIFFERENT quantity from `DEFAULT_EXPOSURE` above despite the shared word:
 * `DEFAULT_EXPOSURE` is the post-chain linear multiplier applied to the whole
 * composited frame before the tone curve (this file's `exposure` field), while
 * the tuning `exposure` is the Milky Way star sprite's own emission factor.
 * Two knobs, two stages of the pipeline, one shared English word — conflating
 * them would point `starIntensity` at the wrong constant.
 *
 * The fade block is the ONE deliberate exception to the seed-from-the-app rule
 * — see its own comment below for why parity there would mean tuning a band
 * that never closes.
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
import { FIELD_CACHE_EYE_TOLERANCE } from '../../../../src/layers/milkyWay/field/cache/data/fieldCacheEyeTolerance';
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
  hiiQuadCap: FIELD_CALIBRATION.render.hiiQuadCap,
  cutFloor: FIELD_CALIBRATION.render.cutFloor,
  youngDiscFadeGone: FIELD_CALIBRATION.render.youngDiscFadeGone,
  youngDiscFadeFull: FIELD_CALIBRATION.render.youngDiscFadeFull,
  orientationSigmaDerivTexels: FIELD_CALIBRATION.render.orientationSigmaDerivTexels,
  orientationSigmaIntegTexels: FIELD_CALIBRATION.render.orientationSigmaIntegTexels,
  analyticExposure: FIELD_CALIBRATION.exposure,
  // The legacy star bag OFF at boot: it is scheduled for deletion
  // (`docs/research/milky-way/goal-and-history.md`), so the analytic field
  // alone is now the subject rather than one side of a comparison — and an
  // unattenuated sprite field sitting in front of the dust map actively
  // misreads what the dust is doing. The pill stays for the A/B. It gates the
  // STAR draws only — the legacy sprite DUST is a separate pill,
  // `legacyDustEnabled` below, and is off at boot too.
  spriteField: false,
  analyticField: true,
  fieldCache: true,
  fieldCacheEyeTolerance: FIELD_CACHE_EYE_TOLERANCE,
  // 0 at boot: the JWST view crossfades in a debug presentation of the dust
  // map, which is not the default look.
  dustViewIntensity: 0,
  // 0 at boot, same rationale as `dustViewIntensity`: it crossfades in a
  // debug presentation of the ISM-map generator's output.
  ismMapViewIntensity: 0,
  // 0 at boot, same rationale — and the pass-chain gate: it only
  // (re-)dispatches while this is above 0 (the field host's
  // `orientationViewWanted`).
  orientationViewIntensity: 0,
  // All four at 1: the composite is unchanged from before these knobs
  // existed until the user moves one — same "identity until touched"
  // discipline as saturation/vignette above.
  ismMapGasWeight: 1,
  ismMapStarsWeight: 1,
  ismMapActivityWeight: 1,
  ismMapDustWeight: 1,
  // 0, unlike the four raw-channel weights above: this is a composite
  // overlay (the exact placement density), not a raw channel, so "identity
  // until touched" here means dark rather than 1 — see `RenderSettings.
  // ismMapSeedingViewWeight`.
  ismMapSeedingViewWeight: 0,
  // 0 at boot, same rationale as the other two debug-view crossfades — and
  // the pass gate: the placement rebuild only runs while this is above 0
  // (see createGalaxyModel.ts's rebuildBubblePlacements).
  bubbleViewIntensity: 0,
  legacyDustEnabled: false,
  dustCloudEnabled: true,
  // ON at boot, which costs nothing: at the boot camera both bands read 1, so
  // the first frame is the same frame it always was. A fade that had to be
  // found and switched on would leave the tool tuning a regime the app never
  // shows, which is what this port exists to stop.
  fadeEnabled: true,
  // The one place this file DELIBERATELY breaks app parity. The app keys the
  // approach band on distance from the SUN, so flying to the galactic centre
  // still leaves the camera ~8 kpc out and the band never closes — the tool
  // would be tuning a fade that never fires. Anchored at the centre, and
  // widened to a band that spans the whole approach (full at 10 u, gone at the
  // centre itself) so the handoff is visible while it is being tuned. The
  // `sun` option stays in `FadeAnchor` to reproduce the app's behaviour.
  fadeAnchor: 'galacticCentre',
  fadeApproachFullAt: 10,
  fadeApproachGoneAt: 0,
  fadeFullPx: MILKY_WAY_FADE_FULL_PX,
  fadeGonePx: MILKY_WAY_FADE_GONE_PX,
};
