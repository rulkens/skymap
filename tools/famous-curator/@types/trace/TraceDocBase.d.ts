import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import type { GalaxyOutline } from '../../../../src/@types/galaxy/GalaxyOutline';
import type { DiscGeometry } from './DiscGeometry';

/** What an edit of the open galaxy starts from, fixed at load. */
export type TraceDocBase = {
  readonly traceCurves: readonly GalaxyArmCurve[];
  readonly tracedCentre: readonly GalaxyOutline[];
  /** The recipe's disk in the loaded photo's pixels; null where the owner draws one. */
  readonly recipeDisc: DiscGeometry | null;
};
