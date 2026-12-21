import type { GridElement } from '../../../@types/grid/GridElement';
import type { SimLaneCounts } from '../../../@types/sim/SimLaneCounts';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { simBufferBytes } from './simBufferBytes';

/**
 * estimateGridBudgetBytes — the sim's total GPU bytes: every buffer in the size table.
 * A size estimate, not a refusal check: `planGridBudget` is the one place that
 * decides whether an allocation fits.
 */
export function estimateGridBudgetBytes(
  dims: Vec3,
  lanes: SimLaneCounts,
  element: GridElement,
): number {
  return Object.values(simBufferBytes(dims, lanes, element)).reduce((sum, bytes) => sum + bytes, 0);
}
