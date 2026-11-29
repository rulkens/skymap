import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import type { CellLabelRole } from '../../../@types/anatomy/CellLabelRole';

/** CELL_LABEL_PARTS — each cell file's part id (its Model toggle, CELL_PARTS / CHAIN_PARTS) for
 * the parts the label table names, so one table labels both scenes; the cell scene has no cone
 * or bipolar cell. cellLabelParts.test.ts checks every id against its file's part list. */
export const CELL_LABEL_PARTS: Readonly<
  Record<CellAssetId, Readonly<Partial<Record<CellLabelRole, string>>>>
> = {
  cell: {
    membrane: 'cellMembrane',
    dendrites: 'cellDendrites',
    nucleus: 'cellNucleus',
    nucleolus: 'cellNucleolus',
    mitochondria: 'cellMitochondria',
    denseBodies: 'cellDenseBodies',
  },
  chain: {
    membrane: 'chainMembrane',
    dendrites: 'chainDendrites',
    nucleus: 'chainNucleus',
    nucleolus: 'chainNucleolus',
    mitochondria: 'chainMitochondria',
    denseBodies: 'chainDenseBodies',
    bipolar: 'chainBipolar',
    pedicle: 'chainConeFoot',
    coneFibre: 'chainConeFibre',
    coneBody: 'chainConeBody',
    innerSegment: 'chainInnerSegment',
    outerSegment: 'chainOuterSegment',
  },
};
