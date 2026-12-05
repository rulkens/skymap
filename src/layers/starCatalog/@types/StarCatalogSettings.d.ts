/**
 * StarCatalogSettings — star-catalog master gate, shared appearance knobs and
 * per-catalog `items`.
 */

import type { StarCatalogId } from './StarCatalogId';
import type { StarCatalogItemSettings } from './StarCatalogItemSettings';

export type StarCatalogSettings = {
  /** The cluster's section switch: core's section rule ANDs it with `items[id].enabled`;
   * consumers read the handed value, never this. */
  enabled: boolean;
  /** Star-billboard radius in PIXELS, shared across catalogs. */
  sizePx: number;
  /** Exposure trim on the starfield; 1.0 is identity (shader baseline). */
  brightness: number;
  /**
   * The "Detail" knob: the CPU octree-cut refine gate, NOT a GPU uniform. Lower
   * ⇒ far boxes split earlier ⇒ fewer lattice cells, more drawn nodes.
   */
  refineThreshold: number;
  /**
   * The "Glow overlap" knob, AGGREGATE-only; 1.0 is identity. Flux-conserving
   * (the peak is divided by the same factor), so it dissolves the box lattice
   * without changing total luminance.
   */
  glowOverlap: number;
  /**
   * ABSOLUTE exposures `starExposureRamp` targets at its near / mid / far
   * anchors (`RAMP_*_MPC`). The shader's `STAR_FLUX_EXPOSURE` already bakes in
   * `SHADER_BAKED_NEAR_EXPOSURE`, so the ramp returns the ratio to it at the
   * near anchor; the mid anchor bends only the segments either side of it.
   */
  exposureNearX: number;
  exposureMidX: number;
  exposureFarX: number;
  /**
   * The "Fog cap": a ceiling on AGGREGATE peak intensity only, DELIBERATELY
   * non-physical — light above it is discarded. Default 0.06.
   */
  aggregateIntensityCap: number;
  /**
   * Debug override of the octree chunk pool's size, in slots; null = the
   * source's per-tier `budgets[tier].slots`.
   */
  chunkSlotsOverride: number | null;
  /**
   * One row per source, each gating only its own stars: `famousStar` the curated
   * map, `sun` the descent's aim point, `sStar` the Galactic-Centre cluster.
   * `gaiaStars.labelEnabled` is inert. A catalog's "loaded" status is its asset
   * slot's own readiness, never a store bit (the singleton-overlay convention).
   */
  items: Record<StarCatalogId, StarCatalogItemSettings>;
};
