import type { CellPart } from '../../../@types/cell/CellPart';

/** CELL_PARTS — the ganglion cell's parts in the Model section's order; the renderer draws the
 * tissue first and the film over it. Colours are the Blender scene's, the nucleolus a light cyan
 * apart from the nucleus's blue. */
export const CELL_PARTS = [
  {
    id: 'cellMembrane',
    label: 'Membrane',
    urlKey: 'membrane',
    node: 'membrane',
    colour: '#E6EBEF',
    look: 'film',
  },
  {
    id: 'cellDendrites',
    label: 'Dendrites',
    urlKey: 'dendrites',
    node: 'dendrites',
    colour: '#E6EBEF',
    look: 'tissue',
  },
  {
    id: 'cellNucleus',
    label: 'Nucleus',
    urlKey: 'nucleus',
    node: 'nucleus',
    colour: '#2338B8',
    look: 'tissue',
    chromatin: 'envelope',
  },
  {
    id: 'cellNucleolus',
    label: 'Nucleolus',
    urlKey: 'nucleolus',
    node: 'nucleolus',
    colour: '#8CE6F2',
    look: 'tissue',
    chromatin: 'excluded',
  },
  {
    id: 'cellMitochondria',
    label: 'Mitochondria',
    urlKey: 'mito',
    node: 'mitochondria',
    colour: '#FFB400',
    look: 'tissue',
  },
  {
    id: 'cellDenseBodies',
    label: 'Dense bodies',
    urlKey: 'dense',
    node: 'denseBodies',
    colour: '#E8168C',
    look: 'tissue',
  },
] as const satisfies readonly CellPart[];
