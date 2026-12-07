/**
 * FieldFramePlan — which field targets one frame encodes and composites, as
 * one value computed once per frame by `planFieldFrame`. The renderer encodes
 * exactly `encodes` and the composite loop adds exactly `composites`, so a
 * target the frame never cleared can't be summed into HDR.
 */
import type { FieldCacheTier } from '../cache/@types/FieldCacheTier';
import type { FieldTargetId } from './FieldTargetId';

export type FieldFramePlan = {
  /** Pass order: the `fromCache` tiers, then the rest as `FIELD_TARGET_IDS` lists them. */
  readonly encodes: readonly FieldTargetId[];
  /** `encodes` minus `'dustMap'`, as `FIELD_TARGET_IDS` lists them; never re-derived. */
  readonly composites: readonly FieldTargetId[];
  /** The members of `encodes` filled from the direction cache this frame in place of their splat pass. */
  readonly fromCache: readonly FieldCacheTier[];
};
