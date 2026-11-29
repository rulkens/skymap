import type { CellDrawFlags } from '../../../@types/cell/CellDrawFlags';
import type { CellPartId } from '../../../@types/cell/CellPartId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { CELL_PARTS } from '../../cell/data/cellParts.constant';

/** The cell renderer's draw flags from the cell's Model toggles, whose ids are the parts' own. */
export function cellFlagsOf(
  values: ParamValues,
  clipPlane: CellDrawFlags['clipPlane'],
): CellDrawFlags {
  return {
    parts: Object.fromEntries(
      CELL_PARTS.map((part) => [part.id, values[part.id] === true]),
    ) as Record<CellPartId, boolean>,
    clipPlane,
  };
}
