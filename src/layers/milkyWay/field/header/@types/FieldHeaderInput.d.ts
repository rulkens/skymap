/**
 * FieldHeaderInput — everything one `FieldUniforms` header needs, all of it
 * per-pass. `packFieldHeaderUniforms` is the only reader. An absent optional
 * lane packs its inert value; `io.wesl`'s header says which shader reads each.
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
  /** The draw call's own instance count: emission components only, the dust slice excluded. */
  readonly emissionCount: number;
  /**
   * The CENTRAL galaxy's share of `emissionCount` (its components pack first).
   * dustAttenuation.wesl's componentEmission gates dust application on it, so
   * an extra's emission can never read the primary's dust; 0 keeps a whole
   * pass out of the attenuation branch.
   */
  readonly primaryCount: number;
  /**
   * The pixel size of THIS pass's own target, not the canvas and not
   * dustMapTex. dustAttenuation.wesl turns a fragment position into a
   * normalized dust UV with it, so it must be the pass's REAL resolution,
   * never borrowed from a sibling pass sharing the same `comps` buffer.
   */
  readonly targetSizePx: Vec2;
  /** Absent means the pass has no dust; the lanes are still written, inert. */
  readonly dust?: FieldDust;
  /** Only the HII headers pass it. Absent packs scale 0, which lets the HII fragments skip the noise sample on a UNIFORM branch. */
  readonly hiiTexture?: HiiTextureLanes;
  readonly debugViews: DebugViewWeights;
  /** `1 - max(every view weight)`, clamped to 0 (`debugGalaxyWeight`): what the galaxy keeps once the debug views have taken their share. */
  readonly galaxyWeight: number;
  readonly ismMapChannels: IsmMapChannelWeights;
  /** Only the FIELD header passes it: ismMapPresent.wesl binds the field header alone. Absent packs all 0. */
  readonly ismMapSeeding?: IsmMapSeedingLanes;
  /** Only the HII headers pass it. Absent packs a neutral (1, 1), so the young fragments' shaped-read multiply is a no-op if ever reached. */
  readonly youngStars?: YoungStarsLanes;
  /** `deriveFieldFrameLanes`'s per-frame blend of `render.starGrainFeatureScaleNear`/`Far` by camera distance; packs to `dustDetail.w`: the multiples of the baked point's sigma past which a grain octave counts as resolved. Only the HII headers pass it. */
  readonly starGrainFeatureScale?: number;
  /**
   * Packs to `io.wesl`'s `camRight.w`: the level, in the units this pass
   * writes to its target, under which a component's column is not drawn
   * (`splatSilhouette.wesl`'s `splatCutSq`). `deriveFieldFrameLanes` scales
   * `render.cutFloor` by the caller's fade, as it scales the exposure, so a
   * fade never moves the cut. Absent packs 0, which turns the adaptive cut off.
   */
  readonly cutFloor?: number;
  /** `render.starGrainWarpAmp` (world units); packs to `perf.y`. Only the HII headers pass it. */
  readonly starGrainWarpAmp?: number;
  /** TEMPORARY workbench knobs: packs to `dustExtinction.w`. Only the HII headers pass it. */
  readonly starGrainLodBias?: number;
  /** TEMPORARY: packs to `dustSlices.w`. Only the HII headers pass it. */
  readonly starGrainFootprintAniso?: number;
  /** TEMPORARY: packs to `perf.x`; absent packs the neutral 1. Only the HII headers pass it. */
  readonly starGrainMean?: number;
  /**
   * The arm-cloud and spur-cloud reservations' `[start, end)` slot ranges in
   * THIS pass's `comps`: `fieldSplat/renorm.wesl` applies each renorm scale
   * only to instances in its range. Only the FIELD header passes them (the
   * clouds live in `fieldComps` alone); absent packs an empty (0, 0) range.
   */
  readonly armCloudRange?: { readonly start: number; readonly end: number };
  readonly spurCloudRange?: { readonly start: number; readonly end: number };
};
