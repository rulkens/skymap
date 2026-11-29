import type { CellColour } from '../../../@types/cell/CellColour';
import { CHROMATIN_COLOUR } from '../../chromatin/data/chromatinLook.constants';

/** CELL_COLOURS — the "tissue" palette, one swatch each: a warm cream cell, the nucleolus a pale
 * pink against the plum nuclear envelope; the bipolar cell and the cone in hues apart from every ganglion
 * colour (gold against the cream, soft rose against the plum and the dense bodies' deeper pink).
 * The cell scene and the chain share the ganglion's colours; the five cone parts share one. */
export const CELL_COLOURS = [
  { id: 'membraneColour', label: 'Membrane', urlKey: 'membranecol', default: '#EFE4D0' },
  {
    id: 'dendritesColour',
    label: 'Dendrites, axon',
    urlKey: 'dendritescol',
    default: '#EFE4D0',
  },
  { id: 'envelopeColour', label: 'Envelope', urlKey: 'envelopecol', default: '#84486A' },
  { id: 'nucleolusColour', label: 'Nucleolus', urlKey: 'nucleoluscol', default: '#F5E0DC' },
  {
    id: 'mitochondriaColour',
    label: 'Mitochondria',
    urlKey: 'mitochondriacol',
    default: '#E0913F',
  },
  { id: 'denseBodiesColour', label: 'Dense bodies', urlKey: 'densebodiescol', default: '#EE78A8' },
  { id: 'bipolarColour', label: 'Bipolar cell', urlKey: 'bipolarcol', default: '#D6AE3C' },
  { id: 'coneColour', label: 'Cone', urlKey: 'conecol', default: '#EEA2B4' },
  // The nucleus's fill, drawn by the chromatin renderer, its swatch on the Chromatin row.
  { id: 'chromatinColour', label: 'Chromatin', urlKey: 'chromatincol', default: CHROMATIN_COLOUR },
] as const satisfies readonly CellColour[];
