import type { StarCatalogId } from './StarCatalogId';
import type { StarCatalogItemSettings } from './StarCatalogItemSettings';

export type StarCatalogSettings = {
  /** Section switch, ANDed with `items[id].enabled` by core: consumers read the handed value. */
  enabled: boolean;
  sizePx: number;
  brightness: number;
  /** CPU octree-cut refine gate, NOT a GPU uniform; lower splits far boxes earlier. */
  refineThreshold: number;
  /** AGGREGATE-only and flux-conserving (the peak is divided by the same factor). */
  glowOverlap: number;
  /** ABSOLUTE exposures at the `RAMP_*_MPC` anchors, see `starExposureRamp`. */
  exposureNearX: number;
  exposureMidX: number;
  exposureFarX: number;
  /** Ceiling on AGGREGATE peak intensity; light above it is discarded, not conserved. */
  aggregateIntensityCap: number;
  /** Octree chunk pool size in slots; null = the source's per-tier budget. */
  chunkSlotsOverride: number | null;
  /** `gaiaStars.labelEnabled` is inert; "loaded" is the asset slot's readiness, not a store bit. */
  items: Record<StarCatalogId, StarCatalogItemSettings>;
};
