import type { CellPart } from '../../../@types/cell/CellPart';

/** CELL_PARTS — the ganglion cell's parts in the Model section's order; the renderer draws the
 * tissue first and the film over it, each in its CELL_COLOURS colour. */
export const CELL_PARTS = [
  {
    id: 'cellMembrane',
    label: 'Membrane',
    urlKey: 'membrane',
    node: 'membrane',
    colour: 'membraneColour',
    look: 'film',
    tone: 'drift',
  },
  {
    id: 'cellDendrites',
    label: 'Dendrites',
    urlKey: 'dendrites',
    node: 'dendrites',
    colour: 'dendritesColour',
    look: 'tissue',
    tone: 'drift',
  },
  {
    id: 'cellNucleus',
    label: 'Nucleus',
    urlKey: 'nucleus',
    node: 'nucleus',
    colour: 'nucleusColour',
    look: 'tissue',
    chromatin: 'envelope',
  },
  {
    id: 'cellNucleolus',
    label: 'Nucleolus',
    urlKey: 'nucleolus',
    node: 'nucleolus',
    colour: 'nucleolusColour',
    look: 'tissue',
    chromatin: 'excluded',
    surface: 'nucleolus',
  },
  {
    id: 'cellMitochondria',
    label: 'Mitochondria',
    urlKey: 'mito',
    node: 'mitochondria',
    colour: 'mitochondriaColour',
    look: 'tissue',
    tone: 'piece',
  },
  {
    id: 'cellDenseBodies',
    label: 'Dense bodies',
    urlKey: 'dense',
    node: 'denseBodies',
    colour: 'denseBodiesColour',
    look: 'tissue',
    tone: 'piece',
    surface: 'lumps',
  },
] as const satisfies readonly CellPart[];
