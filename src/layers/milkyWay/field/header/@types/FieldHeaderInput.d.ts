/**
 * FieldHeaderInput — everything one `FieldUniforms` header needs, all of it
 * per-pass. `packFieldHeaderUniforms` is the only reader.
 */

import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';

import type { DebugViewWeights } from './DebugViewWeights';
import type { FieldView } from '../../@types/FieldView';
import type { FieldDust } from '../../dust/@types/FieldDust';
import type { HiiTextureLanes } from './HiiTextureLanes';
import type { IsmMapChannelWeights } from './IsmMapChannelWeights';
import type { IsmMapSeedingLanes } from './IsmMapSeedingLanes';
import type { YoungStarsLanes } from './YoungStarsLanes';

export type FieldHeaderInput = {
  readonly camera: FieldView;
  /** Whole-field intensity multiplier: emission only, never the dust attenuation. */
  readonly exposure: number;
  /** The draw call's own instance count — dust components are never drawn as quads. */
  readonly emissionCount: number;
  /**
   * The CENTRAL galaxy's share of `emissionCount` (its components pack first).
   * dustAttenuation.wesl's componentEmission gates dust application on it, so
   * an extra's emission can never read the primary's dust; 0 keeps a whole
   * pass out of the attenuation branch.
   */
  readonly primaryCount: number;
  /**
   * The pixel size of THIS pass's own target (`field` for the field header,
   * `extras` for the `hii:extras` one, each HII tier's own target for its
   * own header) — not the canvas, and not dustMapTex, which
   * carries its own divisor. Feeds `counts2.w`, which dustAttenuation.wesl's
   * componentEmission reads for its footprint gates AND turns a fragment position into a normalized
   * dustMapTex UV with (io.wesl's DUST MAP doc) — so this must always be the
   * pass's REAL resolution, never borrowed from a sibling pass sharing the
   * same `comps` buffer.
   */
  readonly targetSizePx: Vec2;
  /** Absent means the pass has no dust; the lanes are still written, inert. */
  readonly dust?: FieldDust;
  /**
   * Absent means the pass draws no HII texture — packed 0/1 (scale/contrast),
   * which is what lets hiiSplat's per-tier fragments (youngFragment.wesl/
   * erosionFragment.wesl/extrasFragment.wesl) skip the noise sample on a
   * UNIFORM branch. Only the HII draw's own header (`model.hiiTexture`) passes real
   * values; the primary field draw's own components never carry a nonzero
   * `textureWeight`, so leaving this absent costs it nothing.
   */
  readonly hiiTexture?: HiiTextureLanes;
  readonly debugViews: DebugViewWeights;
  /**
   * `1 - max(every view weight)`, clamped to 0 — see `debugGalaxyWeight`. Not a
   * member of `debugViews` because it is not a view; it is what the galaxy is
   * left with once they have taken their share.
   */
  readonly galaxyWeight: number;
  readonly ismMapChannels: IsmMapChannelWeights;
  /** Absent means this pass's `bubbleView` carries no seeding overlay — packed inert (all 0), same idiom as `dust`/`hiiTexture`. Only the FIELD header (not the HII one) passes real values: ismMapPresent.wesl binds the field header alone. */
  readonly ismMapSeeding?: IsmMapSeedingLanes;
  /**
   * Absent means this pass draws no young-stars chain — packed to a neutral
   * (1, 1) so hiiSplat/youngFragment.wesl's (and extrasFragment.wesl's young
   * branch) shaped-read multiply is a no-op if ever reached.
   * Only the HII header (`model.youngStars`) carries real values, same
   * asymmetry `hiiTexture` documents above: the field draw's own components
   * never carry a nonzero `starsWeight`.
   */
  readonly youngStars?: YoungStarsLanes;
  /**
   * `deriveFieldFrameLanes`'s per-frame blend of `render.starGrainFeatureScaleNear`/
   * `Far` by camera distance — packs to `io.wesl`'s free `dustDetail.w` lane
   * (that struct's own doc), the multiplier `hiiSplat/starGrain.wesl`'s `starGrainTerm`
   * applies to the baked star-grain point's fixed sigma to get its per-octave
   * band-limit's feature size. Absent packs 0, the same "only the HII header
   * carries a real value" asymmetry as `hiiTexture`/`youngStars` above —
   * harmless, since a pass with no nonzero `textureWeight` component never
   * reaches `starGrainTerm` either.
   */
  readonly starGrainFeatureScale?: number;
  /**
   * `render.hiiQuadCap` — packs to `io.wesl`'s `perf.x` lane, the ceiling
   * `splatSilhouette.wesl`'s `splatNdc` clamps its own quad half-extent to,
   * in NDC units (0 = off). Absent packs 0, the same "only the HII header
   * carries a real value" asymmetry as `hiiTexture`/`youngStars` above — the
   * field header's draw (and `dustMap.wesl`, which binds only that header)
   * never reads this lane, so leaving it absent doesn't change their bytes.
   */
  readonly quadCapNdc?: number;
  /**
   * `render.cutFloor` — packs to `io.wesl`'s `camRight.w`: the level, in the
   * units this pass writes to its target, under which a component's column is
   * not drawn (`splatSilhouette.wesl`'s `splatCutSq`). The shader scales each
   * component's peak by this header's own exposure and galaxy weight, so a
   * pass that is scaled again after it is drawn divides the floor by that
   * scale. Absent packs 0, which turns the adaptive cut off.
   */
  readonly cutFloor?: number;
  /**
   * `render.dustCutFloor` — packs to `io.wesl`'s `dustSlices.w`: the optical
   * depth under which a dust component's column is not accumulated
   * (`dustMap/cut.wesl`). Only the field header carries it: the dust map
   * binds no other. Absent packs 0, which turns the floor off.
   */
  readonly dustCutFloor?: number;
  /**
   * `render.starGrainWarpAmp` — packs to `io.wesl`'s `perf.y` lane,
   * `starGrain.wesl`'s domain-warp displacement amplitude (world units) that
   * keeps the YOUNG STARS point-grain volume from visibly repeating its
   * tile. Absent packs 0, the same "only the HII header carries a real
   * value" asymmetry as `starGrainFeatureScale` above.
   */
  readonly starGrainWarpAmp?: number;
  /**
   * Task 15's arm-cloud/spur-cloud consume-time renorm gates —
   * `GalaxyFieldMixtureResult.armCloudReservation`/`spurCloudReservation`'s
   * own `[offset, offset + count)` slot ranges in THIS pass's `comps`.
   * `fieldSplat/fragment.wesl`'s fs multiplies `armCloudRenorm[0]`/
   * `spurCloudRenorm[0]` into a component's amplitude only when its own
   * `input.inst` falls in the matching range — packs to `io.wesl`'s free
   * `perf.zw`/`counts2.x`+`dustCarve.w` lanes (that struct's own doc).
   * Absent packs an EMPTY range (0, 0), the INVERSE asymmetry from
   * `quadCapNdc`/`starGrainWarpAmp` above: only the FIELD header ever passes
   * real values here, since arm/spur cloud components exist only in
   * `fieldComps`, never `hiiComps`.
   */
  readonly armCloudRange?: { readonly start: number; readonly end: number };
  readonly spurCloudRange?: { readonly start: number; readonly end: number };
};
