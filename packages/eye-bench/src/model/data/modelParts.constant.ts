import type { ModelPart } from '../../../@types/model/ModelPart';

/**
 * MODEL_PARTS — the Model section's part tree, parents before their children: every row is a
 * toggle and a link key (its id in lower case), and a row off hides everything under it. A row
 * with rows under it heads a `step`, a flat panel group of those rows (`modelStepOf`). The panel,
 * the link, the eye's sub-layers, the cell meshes' switches (`meshes`; their look is
 * `CELL_MESH_LOOKS`) and the Ganglion cell site all read it.
 */
export const MODEL_PARTS = [
  { id: 'eyeball', label: 'Eyeball', urlKey: 'eyeball', default: true, subLayer: 'eyeball' },
  { id: 'muscles', label: 'Muscles', urlKey: 'muscles', default: true, subLayer: 'muscles' },
  { id: 'iris', label: 'Iris', urlKey: 'iris', default: true, subLayer: 'iris' },
  { id: 'lens', label: 'Lens', urlKey: 'lens', default: true, subLayer: 'lens' },
  { id: 'ciliary', label: 'Ciliary body', urlKey: 'ciliary', default: true, subLayer: 'ciliary' },
  {
    id: 'retinaSurface',
    label: 'Retina surface',
    urlKey: 'retinasurface',
    default: true,
    subLayer: 'retina',
  },
  {
    id: 'retinaLayers',
    label: 'Retina layers (OCT)',
    urlKey: 'retinalayers',
    default: false,
    subLayer: 'retinaLayers',
    title:
      'The OCT scan’s layers round the fovea. They show anyway once the camera is inside the eye; this forces them on from outside, for a cut.',
  },
  // The cone to ganglion chain in the eye (CELL_ASSETS.chain).
  {
    id: 'cells',
    label: 'Cells',
    urlKey: 'cells',
    default: true,
    step: 'Cells',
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
    meshes: ['pedicle', 'coneFibre', 'coneBody', 'innerSegment', 'outerSegment'],
    title:
      'Modelled, not traced, past its foot: the EM data holds only this cone’s pedicle. Its fibre, body and segments are simple shapes of a typical foveal cone’s size, set on the drawn retina layers.',
  },
  {
    id: 'bipolar',
    label: 'Bipolar cell',
    parent: 'cells',
    urlKey: 'bipolar',
    default: true,
    colour: 'bipolarColour',
    meshes: ['bipolar'],
  },
  {
    id: 'ganglion',
    label: 'Ganglion cell',
    parent: 'cells',
    urlKey: 'ganglion',
    default: true,
    step: 'Ganglion cell',
  },
  // Its membrane and dendrites meet edge to edge: one shown without the other leaves a hole.
  {
    id: 'membrane',
    label: 'Membrane',
    parent: 'ganglion',
    urlKey: 'membrane',
    default: true,
    colour: 'membraneColour',
    meshes: ['membrane'],
  },
  {
    id: 'dendrites',
    label: 'Dendrites and axon',
    parent: 'ganglion',
    urlKey: 'dendrites',
    default: true,
    colour: 'dendritesColour',
    meshes: ['dendrites'],
  },
  {
    id: 'mitochondria',
    label: 'Mitochondria',
    parent: 'ganglion',
    urlKey: 'mitochondria',
    default: true,
    colour: 'mitochondriaColour',
    meshes: ['mitochondria'],
  },
  {
    id: 'denseBodies',
    label: 'Dense bodies',
    parent: 'ganglion',
    urlKey: 'densebodies',
    default: true,
    colour: 'denseBodiesColour',
    meshes: ['denseBodies'],
  },
  {
    id: 'nucleus',
    label: 'Nucleus',
    parent: 'ganglion',
    urlKey: 'nucleus',
    default: true,
    step: 'Ganglion nucleus',
  },
  {
    id: 'envelope',
    label: 'Envelope',
    parent: 'nucleus',
    urlKey: 'envelope',
    default: true,
    colour: 'envelopeColour',
    meshes: ['envelope'],
  },
  {
    id: 'nucleolus',
    label: 'Nucleolus',
    parent: 'nucleus',
    urlKey: 'nucleolus',
    default: true,
    colour: 'nucleolusColour',
    meshes: ['nucleolus'],
  },
  // Drawn by the chromatin renderer (createChromatinRenderer).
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
  // The real chains round it in two rings, faint (`setNeighbours`).
  {
    id: 'neighbours',
    label: 'Neighbours',
    parent: 'cells',
    urlKey: 'neighbours',
    default: true,
    title:
      'The chains round this one in the same EM data, in a near ring and a fainter far ring, drawn faint so this one stands out in the middle. Their cones past the foot are modelled.',
  },
] as const satisfies readonly ModelPart[];
