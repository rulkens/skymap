import type { CellMeshLook } from '../../../@types/cell/CellMeshLook';

const MODELLED = { colour: 'coneColour', look: 'tissue', tone: 'drift', modelled: true } as const;

/** CELL_MESH_LOOKS — every cell mesh's look by mesh id, in either file that holds it
 * (`CELL_ASSETS`): its palette colour, its shading, tone and surface, and its part in the
 * chromatin. The cone's five meshes share one colour, each with its own look. */
export const CELL_MESH_LOOKS = {
  membrane: { colour: 'membraneColour', look: 'film', tone: 'drift' },
  dendrites: { colour: 'dendritesColour', look: 'tissue', tone: 'drift', synapses: true },
  mitochondria: { colour: 'mitochondriaColour', look: 'tissue', tone: 'piece' },
  denseBodies: { colour: 'denseBodiesColour', look: 'tissue', tone: 'piece', surface: 'lumps' },
  envelope: { colour: 'envelopeColour', look: 'tissue', chromatin: 'envelope' },
  nucleolus: {
    colour: 'nucleolusColour',
    look: 'tissue',
    chromatin: 'excluded',
    surface: 'nucleolus',
  },
  bipolar: { colour: 'bipolarColour', look: 'tissue', tone: 'drift', synapses: true },
  pedicle: { colour: 'coneColour', look: 'tissue', tone: 'drift', synapses: true },
  coneFibre: MODELLED,
  coneBody: MODELLED,
  innerSegment: MODELLED,
  outerSegment: MODELLED,
} as const satisfies Record<string, CellMeshLook>;
