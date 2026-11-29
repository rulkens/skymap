import type { CellDrawFlags } from '../../../@types/cell/CellDrawFlags';
import type { CellPart } from '../../../@types/cell/CellPart';
import type { ParamId } from '../../../@types/params/ParamId';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** A cell renderer's draw flags from its parts' Model toggles, whose ids are the parts' own, and
 * the Chromatin and Neighbours toggles. */
export function cellFlagsOf(
  values: ParamValues,
  parts: readonly CellPart[],
  clipPlane: CellDrawFlags['clipPlane'],
): CellDrawFlags {
  return {
    parts: Object.fromEntries(parts.map((part) => [part.id, values[part.id as ParamId] === true])),
    clipPlane,
    chromatin: values.chromatin === true,
    neighbours: values.neighbours === true,
  };
}
