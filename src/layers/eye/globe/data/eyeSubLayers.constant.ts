import type { EyeSubLayer } from '../@types/subLayers/EyeSubLayer';
import { EYE_GLB_NODES } from './eyeGlbNodes.constants';

/**
 * EYE_SUB_LAYERS — the parts of the eye model that draw and toggle as one, in draw order. A row's
 * nodes are what the parser keeps for it (`EyeGeometry.surfaces[id]`); its label, link key and
 * default are for the bench's Model toggle.
 */
export const EYE_SUB_LAYERS = [
  {
    id: 'eyeball',
    label: 'Eyeball',
    urlKey: 'eyeball',
    default: true,
    nodes: [EYE_GLB_NODES.shell],
  },
  {
    id: 'muscles',
    label: 'Muscles',
    urlKey: 'muscles',
    default: true,
    nodes: [...EYE_GLB_NODES.muscles, EYE_GLB_NODES.trochlea, EYE_GLB_NODES.annulus],
  },
  {
    id: 'retina',
    label: 'Retina',
    urlKey: 'retina',
    default: true,
    nodes: [EYE_GLB_NODES.retina],
  },
  {
    // Not from the model: the OCT scan's boundaries round the fovea (createRetinaLayersDraw).
    id: 'retinaLayers',
    label: 'Retina layers (OCT)',
    urlKey: 'retinaLayers',
    default: false,
    nodes: [],
  },
  {
    id: 'ciliary',
    label: 'Ciliary body',
    urlKey: 'ciliary',
    default: true,
    nodes: [EYE_GLB_NODES.ciliary],
  },
  {
    id: 'iris',
    label: 'Iris',
    urlKey: 'iris',
    default: true,
    nodes: [EYE_GLB_NODES.iris],
  },
  {
    id: 'lens',
    label: 'Lens',
    urlKey: 'lens',
    default: true,
    nodes: [EYE_GLB_NODES.lens],
  },
] as const satisfies readonly EyeSubLayer[];
