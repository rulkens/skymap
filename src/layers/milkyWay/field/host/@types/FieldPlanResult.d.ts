import type { FieldCacheWake } from '../../cache/@types/FieldCacheWake';
import type { FieldFramePlan } from '../../@types/FieldFramePlan';

/** One frame's plan, and what the direction cache needs of the frame loop to get to serving. */
export type FieldPlanResult = {
  readonly plan: FieldFramePlan;
  readonly cacheWake: FieldCacheWake;
};
