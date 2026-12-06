import type { DetailRegionDraw } from '../../../../@types/rendering/DetailRegionDraw';

/** The region planner's value for one frame. */
export type DetailRegionFrame<Id extends string> = {
  /** Every field id; null for a field with no region. */
  readonly draws: Readonly<Record<Id, DetailRegionDraw | null>>;
  readonly busy: boolean;
};
