import type { ModelPart } from '../../../@types/model/ModelPart';

const MODELLED =
  'Modelled, not traced: the EM data holds only this cone’s foot. Its fibre, body and segments are simple shapes of a typical foveal cone’s size, set on the drawn retina layers.';
const CONE = { parent: 'cone', default: true, cell: { look: 'tissue', tone: 'drift' } } as const;
const MODELLED_CONE = {
  ...CONE,
  title: MODELLED,
  cell: { ...CONE.cell, modelled: true },
} as const;

/**
 * MODEL_PARTS — the Model section's part tree, parents before their children: every row is a
 * toggle and a link key (its id in lower case), and a row off hides everything under it. The
 * panel, the link, the eye's sub-layers, the cell files' parts (`CELL_ASSETS` names only their
 * nodes), the cell labels and the Ganglion cell site all read it. Each scene shows the subtree
 * under its `modelRoot` (`BENCH_SCENES`): the cell scene the ganglion's.
 */
export const MODEL_PARTS = [
  { id: 'eyeball', label: 'Eyeball', urlKey: 'eyeball', default: true, subLayer: 'eyeball' },
  { id: 'muscles', label: 'Muscles', urlKey: 'muscles', default: true, subLayer: 'muscles' },
  { id: 'iris', label: 'Iris', urlKey: 'iris', default: true, subLayer: 'iris' },
  { id: 'lens', label: 'Lens', urlKey: 'lens', default: true, subLayer: 'lens' },
  { id: 'ciliary', label: 'Ciliary body', urlKey: 'ciliary', default: true, subLayer: 'ciliary' },
  { id: 'retina', label: 'Retina', urlKey: 'retina', default: true },
  {
    id: 'retinaSurface',
    label: 'Surface',
    parent: 'retina',
    urlKey: 'retinasurface',
    default: true,
    subLayer: 'retina',
  },
  {
    id: 'retinaLayers',
    label: 'Layers (OCT)',
    parent: 'retina',
    urlKey: 'retinalayers',
    default: false,
    subLayer: 'retinaLayers',
    title:
      'The OCT scan’s layers round the fovea. They show anyway once the camera is inside the eye; this forces them on from outside, for a cut.',
  },
  // The cone to ganglion chain in the eye (CELL_ASSETS.chain), off to start.
  {
    id: 'cells',
    label: 'Cells',
    parent: 'retina',
    urlKey: 'cells',
    default: false,
    folded: true,
    title:
      'One cone, the bipolar cell it feeds and the ganglion cell that feeds on, at true size and place 0.5 mm from the fovea (EM data, HFseg1). They lie inside the retina: a cut shows them.',
  },
  {
    id: 'cone',
    label: 'Cone',
    parent: 'cells',
    urlKey: 'cone',
    default: true,
    colour: 'coneColour',
    folded: true,
  },
  {
    ...CONE,
    id: 'pedicle',
    label: 'Pedicle',
    urlKey: 'pedicle',
    cell: { ...CONE.cell, synapses: true },
  },
  { ...MODELLED_CONE, id: 'coneFibre', label: 'Fibre', urlKey: 'conefibre' },
  { ...MODELLED_CONE, id: 'coneBody', label: 'Cell body', urlKey: 'conebody' },
  { ...MODELLED_CONE, id: 'innerSegment', label: 'Inner segment', urlKey: 'innersegment' },
  { ...MODELLED_CONE, id: 'outerSegment', label: 'Outer segment', urlKey: 'outersegment' },
  {
    id: 'bipolar',
    label: 'Bipolar cell',
    parent: 'cells',
    urlKey: 'bipolar',
    default: true,
    colour: 'bipolarColour',
    cell: { look: 'tissue', tone: 'drift', synapses: true },
  },
  { id: 'ganglion', label: 'Ganglion cell', parent: 'cells', urlKey: 'ganglion', default: true },
  // Its membrane and dendrites meet edge to edge: one shown without the other leaves a hole.
  {
    id: 'membrane',
    label: 'Membrane',
    parent: 'ganglion',
    urlKey: 'membrane',
    default: true,
    colour: 'membraneColour',
    cell: { look: 'film', tone: 'drift' },
  },
  {
    id: 'dendrites',
    label: 'Dendrites, axon',
    parent: 'ganglion',
    urlKey: 'dendrites',
    default: true,
    colour: 'dendritesColour',
    cell: { look: 'tissue', tone: 'drift', synapses: true },
  },
  {
    id: 'mitochondria',
    label: 'Mitochondria',
    parent: 'ganglion',
    urlKey: 'mitochondria',
    default: true,
    colour: 'mitochondriaColour',
    cell: { look: 'tissue', tone: 'piece' },
  },
  {
    id: 'denseBodies',
    label: 'Dense bodies',
    parent: 'ganglion',
    urlKey: 'densebodies',
    default: true,
    colour: 'denseBodiesColour',
    cell: { look: 'tissue', tone: 'piece', surface: 'lumps' },
  },
  { id: 'nucleus', label: 'Nucleus', parent: 'ganglion', urlKey: 'nucleus', default: true },
  {
    id: 'envelope',
    label: 'Envelope',
    parent: 'nucleus',
    urlKey: 'envelope',
    default: true,
    colour: 'envelopeColour',
    cell: { look: 'tissue', chromatin: 'envelope' },
  },
  {
    id: 'nucleolus',
    label: 'Nucleolus',
    parent: 'nucleus',
    urlKey: 'nucleolus',
    default: true,
    colour: 'nucleolusColour',
    cell: { look: 'tissue', chromatin: 'excluded', surface: 'nucleolus' },
  },
  // Drawn by the chromatin renderer, in either scene (createChromatinRenderer).
  {
    id: 'chromatin',
    label: 'Chromatin',
    parent: 'nucleus',
    urlKey: 'chromatin',
    default: false,
    colour: 'chromatinColour',
    title:
      'Fills the nucleus with DNA wound on nucleosomes, a generated 1 µm cube repeated in turned copies. Close up each nucleosome shows; farther out fewer, larger beads stand in. The nuclear envelope turns clear to show it.',
  },
  // Four more chains beside it, faint (`setNeighbours`); off to start, so nothing more is fetched.
  {
    id: 'neighbours',
    label: 'Neighbours',
    parent: 'cells',
    urlKey: 'neighbours',
    default: false,
    title:
      'Four more chains from the same EM data, two toward the fovea and two away, drawn faint so this one stands out in the middle. Only their cone feet are in the data.',
  },
] as const satisfies readonly ModelPart[];
