import type { CellDrawFlags } from '../../../../../src/layers/retinalCells/chain/@types/CellDrawFlags';
import type { CellPart } from '../../../../../src/layers/retinalCells/chain/@types/CellPart';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { CELL_COLOURS } from '../data/cellColours.constant';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';
import { modelPartOfMesh } from '../../model/utils/modelPartOfMesh';

/** A cell renderer's draw flags from the part tree (each part, the Chromatin row whole or none,
 * and Neighbours, drawn only with every row above them on) and the palette's swatches. */
export function cellFlagsOf(
  values: ParamValues,
  parts: readonly CellPart[],
  clipPlane: CellDrawFlags['clipPlane'],
): CellDrawFlags {
  return {
    parts: Object.fromEntries(
      parts.map((part) => [part.id, isModelPartDrawn(values, modelPartOfMesh(part.id))]),
    ),
    colours: Object.fromEntries(
      CELL_COLOURS.map(({ id }) => [id, values[id] as `#${string}`]),
    ) as CellDrawFlags['colours'],
    clipPlane,
    chromatin: isModelPartDrawn(values, 'chromatin') ? 1 : 0,
    neighbours: isModelPartDrawn(values, 'neighbours'),
  };
}
