import type { CellColour } from '../../../@types/params/CellColour';
import { CELL_PALETTE } from '../../../../../src/layers/retinalCells/chain/data/cellPalette.constant';

const P = CELL_PALETTE;

/** CELL_COLOURS — one swatch per colour of the cells' palette (`CELL_PALETTE`): its name and link
 * key, its default the palette's. The chromatin's sits on the Chromatin row. */
export const CELL_COLOURS = [
  { id: 'membraneColour', label: 'Membrane', urlKey: 'membranecol', default: P.membraneColour },
  {
    id: 'dendritesColour',
    label: 'Dendrites and axon',
    urlKey: 'dendritescol',
    default: P.dendritesColour,
  },
  { id: 'envelopeColour', label: 'Envelope', urlKey: 'envelopecol', default: P.envelopeColour },
  { id: 'nucleolusColour', label: 'Nucleolus', urlKey: 'nucleoluscol', default: P.nucleolusColour },
  {
    id: 'mitochondriaColour',
    label: 'Mitochondria',
    urlKey: 'mitochondriacol',
    default: P.mitochondriaColour,
  },
  {
    id: 'denseBodiesColour',
    label: 'Dense bodies',
    urlKey: 'densebodiescol',
    default: P.denseBodiesColour,
  },
  { id: 'bipolarColour', label: 'Bipolar cell', urlKey: 'bipolarcol', default: P.bipolarColour },
  { id: 'coneColour', label: 'Cone', urlKey: 'conecol', default: P.coneColour },
  { id: 'chromatinColour', label: 'Chromatin', urlKey: 'chromatincol', default: P.chromatinColour },
] as const satisfies readonly CellColour[];
