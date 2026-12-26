import { refOfResolution } from '../../../../../src/utils/selection/refOfResolution';
import type { PlacedRow } from '../../../../../src/@types/engine/selection/PlacedRow';
import type { SelectionResolver } from '../../../../../src/@types/engine/selection/SelectionResolver';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';

/** Where a focus id's object sits at `simDays`, world Mpc; null until its catalog row is loaded. */
export function focusPosition(
  selection: SelectionResolver,
  id: string,
  simDays: number,
): Vec3 | null {
  const row = selection.extractRow(
    refOfResolution(selection.resolveFocusId(id)),
    simDays,
  ) as PlacedRow | null;
  return row?.positionMpc ?? null;
}
