/**
 * Cross-file naming/units contract (comments.md budget exception): every field
 * below states which app setting it mirrors, under what name, and in what
 * units, which is what keeps the tool and the runtime from drifting apart.
 *
 * RenderSettings — per-frame compositing and display knobs, separated from
 * LodSettings along the GPU boundary: camera UBO (view-dependent LOD) vs
 * post-chain uniforms. The star-pass block is the compositing half of the
 * app's `MilkyWayCloudTuning`; `starIntensity` and `sizeScale` are renamed.
 */

import type { ToneMapCurve } from '../../../../src/@types/data/ToneMapCurve';
import type { FadeAnchor } from './FadeAnchor';

export type RenderSettings = {
  /** Linear multiplier applied before the tone curve. Seeded from the app's DEFAULT_EXPOSURE. */
  readonly exposure: number;
  /** Bloom strength — the app's `settings.bloom.strength`. */
  readonly bloom: number;
  /** Bloom prefilter threshold — the app's `settings.bloom.threshold`. */
  readonly bloomThreshold: number;
  /** Tool-only grade: 1 = identity (app parity). */
  readonly saturation: number;
  /** Tool-only grade: 0 = identity (app parity). */
  readonly vignette: number;
  /** Tool-only: apply pow(c, 1/2.2) after the tone curve. false = app parity. */
  readonly gammaEncode: boolean;
  /** Tone curve, seeded from the app's DEFAULT_TONE_MAP_CURVE (Reinhard-extended). */
  readonly tonemap: ToneMapCurve;

  /** Sprite world-size multiplier — the app's `MilkyWayCloudTuning.starSizeScale`. */
  readonly sizeScale: number;
  /** Sprite emission factor — the app's `MilkyWayCloudTuning.exposure`, a different quantity from this file's own `exposure` field above; see `defaultRenderSettings.ts`. */
  readonly starIntensity: number;
  /** Sprite half-extent FLOOR in pixels of the star target (the anti-sparkle lever) — the app's `MilkyWayCloudTuning.starPxMin`. */
  readonly starPxMin: number;
  /** Sprite half-extent CAP in pixels of the star target — the app's `MilkyWayCloudTuning.starPxMax`. */
  readonly starPxMax: number;
  /** Fragment profile blend, 0 = tight core+glow, 1 = broad Gaussian at equal integral — the app's `MilkyWayCloudTuning.softness`. */
  readonly softness: number;
  /** Downsample divisor of the star pass's offscreen — the app's `MilkyWayCloudTuning.aggregateDivisor`. The one knob here that reaches the frame by reallocating a texture rather than by riding the uniform, and the one `starPxMin`/`starPxMax` are stated in the pixels of. */
  readonly aggregateDivisor: number;
  /** Downsample divisor of the ANALYTIC field's own offscreen. Separate from `aggregateDivisor` because the field is fill-bound and low-frequency: it takes a far coarser target than sprites do without a visible difference. Also reallocates rather than riding the uniform. */
  readonly fieldDivisor: number;
  /** Downsample divisor of the dust-column map's own offscreen. Separate from `fieldDivisor` because the dust splat is much higher-frequency than the smooth emission field — see `defaultRenderSettings.ts`. Also reallocates rather than riding the uniform. */
  readonly dustDivisor: number;
  /** Downsample divisor of `hiiTex`, home to the `hii:extras` span alone (background extras' whole HII contribution — see `hiiSplat/extrasFragment.wesl`'s header for why it can't split further). 1 by default for the same firefly reason `shellsDivisor` is: a shell embedded in an extra is still small and bright. Also reallocates rather than riding the uniform. */
  readonly extrasDivisor: number;
  /** Downsample divisor of the shells tier's own offscreen — a shell sprite is small and bright by construction, so sharing a coarser target collapses it under a texel and bloom promotes the spike into a firefly. Also reallocates rather than riding the uniform. */
  readonly shellsDivisor: number;
  /** Downsample divisor of the young-stars tier's own offscreen — same firefly reasoning as `shellsDivisor`: a young-stars association is small and bright, not a candidate for the field's coarser compromise. Also reallocates rather than riding the uniform. */
  readonly youngDivisor: number;
  /** Downsample divisor of the DIG (diffuse ionized gas) tier's own offscreen — DIG is the biggest, softest of the HII tier's quads (worst overdraw contributor at close zoom) but also its lowest-frequency content, so it tolerates a much coarser target than shells/young do. Also reallocates rather than riding the uniform. */
  readonly digDivisor: number;
  /**
   * boundRadius multiple where an HII component the eye is approaching starts
   * fading toward nothing instead of shading its fullscreen-fallback quad at
   * full cost. Must exceed `hiiNearFadeEnd`, or the fade disables
   * (`hiiSplat/shadeCommon.wesl`'s `hiiNearFade`). Defaults to `SPLAT_CUT` (4.5).
   */
  readonly hiiNearFadeStart: number;
  /** boundRadius multiple where the component has fully collapsed, closer in than `hiiNearFadeStart`. */
  readonly hiiNearFadeEnd: number;
  /**
   * Multiplier on the baked star-grain point's fixed sigma
   * (`hiiSplat/starGrain.wesl`'s `STAR_GRAIN_POINT_SIGMA_FRAC`) that sets
   * `starGrainTerm`'s band-limit feature size. The NEAR end of a pair,
   * calibrated at close approach: `deriveFieldFrameLanes` blends Near/Far by
   * log camera distance (in disc radii) into the one scalar the header carries.
   */
  readonly starGrainFeatureScaleNear: number;
  /** The FAR end of the pair, calibrated for whole-galaxy framing, where the grain must read at a coarser scale to stay visible. */
  readonly starGrainFeatureScaleFar: number;
  /**
   * Domain-warp displacement amplitude (world units) `starGrain.wesl` applies
   * to the YOUNG STARS point-grain lookup, which keeps a long chain from
   * repeating the same constellation every tile (`STAR_GRAIN_TILE_UNITS` =
   * 0.64 world units). Past about 1x the tile width the warp shreds the grain.
   */
  readonly starGrainWarpAmp: number;
  /** TEMPORARY: mip levels added to every grain octave's level; negative keeps speckle further out. */
  readonly starGrainLodBias: number;
  /** TEMPORARY: 0..1, grain footprint blends in log space from the widest screen axis (0) to the narrowest (1). */
  readonly starGrainFootprintAniso: number;
  /** TEMPORARY: multiplier on the final grain term. */
  readonly starGrainMean: number;
  /**
   * The adaptive cut's floor (`splatSilhouette.wesl`'s `splatCutSq`): a field
   * or HII component is drawn only out to where its own column falls under
   * this level, in the units its target holds. 0 = off, every component
   * drawn to `SPLAT_CUT` sigma.
   */
  readonly cutFloor: number;
  /**
   * The young-stars tier is not drawn while the eye is within this distance of
   * the disc, a fraction of the galaxy's outer radius (`youngDiscFade`): the
   * app shows its own stars there. Fades in up to `youngDiscFadeFull`.
   */
  readonly youngDiscFadeGone: number;
  /** Eye distance from the disc, same unit, from which the young tier is at full exposure. */
  readonly youngDiscFadeFull: number;

  /** SPIKE, tool-only: draw the sprite star field. Off isolates the analytic field. */
  readonly spriteField: boolean;
  /** SPIKE, tool-only: draw the analytic Gaussian-mixture field into the same target. */
  readonly analyticField: boolean;
  /**
   * SPIKE, tool-only: whole-field intensity multiplier for the analytic pass.
   * 1.0 is the calibration point the field was tuned at by eye against the
   * reference gallery (`FIELD_EXPOSURE_GAUGE`), NOT a parity point with the
   * sprite field; absolute flux is anchored on `GalaxyDescription.luminosity`.
   */
  readonly analyticExposure: number;
  /**
   * "JWST" view crossfade weight: 0 = pure galaxy, 1 = the primary galaxy's
   * dust-column map alone (a hot MIRI-ish palette), values between blend the
   * two additively. Requires `analyticField`.
   */
  readonly dustViewIntensity: number;
  /**
   * ISM-map crossfade weight: 0 = pure galaxy, 1 = the fluid generator's
   * log-polar output alone. The generator seeds the dust placement and the
   * orientation field, so this view says whether a fault in either starts here.
   */
  readonly ismMapViewIntensity: number;
  /**
   * Orientation-overlay crossfade weight: 0 = pure galaxy, 1 = the GPU
   * structure-tensor chain's coherence-scaled crest orientation alone. Hue is
   * the pitch angle (period π, `orientationPresent.wesl`), value is coherence.
   * Above 0 it also keeps the pass chain alive (the `orientation:tex` stage
   * row's `wanted`).
   */
  readonly orientationViewIntensity: number;
  /**
   * Gaussian sigma, in ismMap grid texels, of the orientation chain's
   * field-smoothing stage (before the central-difference gradient).
   * Deliberately SMALLER than `orientationSigmaIntegTexels`: a structure
   * tensor wants a small derivative scale and an integration scale
   * conventionally 2-3x it. Moving it re-dispatches the pass chain.
   */
  readonly orientationSigmaDerivTexels: number;
  /**
   * Gaussian sigma, in ismMap grid texels, of the tensor-smoothing stage
   * (after Jxx/Jxy/Jyy are built, before the coherence readout). One sigma
   * for both stages floors coherence near 0.5 on pure noise instead of near 0.
   */
  readonly orientationSigmaIntegTexels: number;
  /**
   * ISM-map channel weight for `gas` (io.wesl's `ismMapChannels.x`): unspent
   * ISM fuel, 1 nearly everywhere on a quiet disc. The palette's dimmest
   * channel, so zeroing the other three is the only way to see it. Only
   * reachable while `ismMapViewIntensity` is above 0, like the four below.
   */
  readonly ismMapGasWeight: number;
  /** ISM-map channel weight for `stars` (io.wesl's `ismMapChannels.y`): the young-stars tracer, deposited at SF events and decaying on the run's dissolution clock. */
  readonly ismMapStarsWeight: number;
  /** ISM-map channel weight for `activity` (io.wesl's `ismMapChannels.z`): the accumulated trace of every front that passed, decayed per step by `activityDecay`. */
  readonly ismMapActivityWeight: number;
  /**
   * ISM-map channel weight for the conserved dust channel (io.wesl's
   * `ismMapChannels.w`): swept dust, unclamped past ambient, so rims
   * legitimately overshoot to the 8.0 ceiling and lowering the weight is what
   * pulls them back into a readable range.
   */
  readonly ismMapDustWeight: number;
  /**
   * ISM-map SEEDING view weight, NOT a channel isolation: it renders the
   * composite density the dust placement's CDF sampler consumes, so placement
   * is judged directly, not inferred from raw channels. A composite overlay,
   * so it defaults to 0 where the four above default to 1. Shows the density
   * BEFORE texel-area weighting: the CDF multiplies by area, so outer texels
   * weigh more than they glow here.
   */
  readonly ismMapSeedingViewWeight: number;
  /**
   * Bubble-view crossfade weight: 0 = pure galaxy, 1 = the SF-event catalog's
   * bubble/cavity placements alone (buildDustBubblePlacements.ts), a SECOND
   * star-formation model the ISM-map generator never sees. Also the layer's
   * gate: the placement rebuild only runs while this is above 0
   * (`createGalaxyModel.ts`'s `rebuildBubblePlacements`).
   */
  readonly bubbleViewIntensity: number;
  /**
   * DUST (LEGACY) header pill: off forces the sprite generator's dust knobs
   * (`spriteDust`, `dustRingStrength`) to 0 in the copy handed to the engine,
   * leaving the stored `galaxy` params (and the sliders showing them)
   * untouched — see the gate in `engineBridge.ts`.
   */
  readonly legacyDustEnabled: boolean;
  /** DUST CLOUD header pill: off forces `dust.cloud.count` to 0 in the copy handed to the engine, as `legacyDustEnabled` does (`engineBridge.ts`). */
  readonly dustCloudEnabled: boolean;

  /**
   * The app's Milky-Way visibility fade, so the cloud can be tuned in the
   * regime the app shows it in. Off pins alpha at 1. The band edges are
   * tunable here where the app has them as constants; they SEED from the
   * app's own values, so leaving them alone is app parity (`deriveMilkyWayFade`).
   */
  readonly fadeEnabled: boolean;
  /** Which point the bands measure the camera's distance from — the load-bearing knob. */
  readonly fadeAnchor: FadeAnchor;
  /** Near-side approach band's full edge, GENERATOR units (app: 0.002 Mpc). */
  readonly fadeApproachFullAt: number;
  /** Near-side approach band's gone edge, GENERATOR units (app: 0.0002 Mpc). */
  readonly fadeApproachGoneAt: number;
  /** Far-side apparent-size band's full edge, canvas px (app: MILKY_WAY_FADE_FULL_PX). */
  readonly fadeFullPx: number;
  /** Far-side apparent-size band's gone edge, canvas px (app: MILKY_WAY_FADE_GONE_PX). */
  readonly fadeGonePx: number;
};
