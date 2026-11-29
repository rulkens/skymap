import type { CellPart } from '../../../@types/cell/CellPart';

/** CELL_PARTS — the ganglion cell's parts in the Model section's order; the renderer draws the
 * tissue first and the film over it. The "tissue" palette: a warm cream cell, the nucleolus a pale
 * pink against the plum nucleus. */
export const CELL_PARTS = [
  {
    id: 'cellMembrane',
    label: 'Membrane',
    urlKey: 'membrane',
    node: 'membrane',
    colour: '#EFE4D0',
    look: 'film',
  },
  {
    id: 'cellDendrites',
    label: 'Dendrites',
    urlKey: 'dendrites',
    node: 'dendrites',
    colour: '#EFE4D0',
    look: 'tissue',
  },
  {
    id: 'cellNucleus',
    label: 'Nucleus',
    urlKey: 'nucleus',
    node: 'nucleus',
    colour: '#84486A',
    look: 'tissue',
    chromatin: 'envelope',
  },
  {
    id: 'cellNucleolus',
    label: 'Nucleolus',
    urlKey: 'nucleolus',
    node: 'nucleolus',
    colour: '#F5E0DC',
    look: 'tissue',
    chromatin: 'excluded',
  },
  {
    id: 'cellMitochondria',
    label: 'Mitochondria',
    urlKey: 'mito',
    node: 'mitochondria',
    colour: '#E0913F',
    look: 'tissue',
  },
  {
    id: 'cellDenseBodies',
    label: 'Dense bodies',
    urlKey: 'dense',
    node: 'denseBodies',
    colour: '#EE78A8',
    look: 'tissue',
  },
] as const satisfies readonly CellPart[];
