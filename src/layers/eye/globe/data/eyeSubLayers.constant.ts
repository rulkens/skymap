import type { EyeSubLayer } from '../@types/subLayers/EyeSubLayer';
import { EYE_GLB_NODES } from './eyeGlbNodes.constants';

/**
 * EYE_SUB_LAYERS — the parts of the eye model that draw and toggle as one, in draw order. A row's
 * nodes are what the parser keeps for it (`EyeGeometry.surfaces[id]`); its default is what a draw
 * without flags shows (the bench's part tree switches each).
 */
export const EYE_SUB_LAYERS = [
  {
    id: 'eyeball',
    default: true,
    nodes: [EYE_GLB_NODES.shell],
  },
  {
    id: 'muscles',
    default: true,
    nodes: [...EYE_GLB_NODES.muscles, EYE_GLB_NODES.trochlea, EYE_GLB_NODES.annulus],
  },
  {
    id: 'retina',
    default: true,
    nodes: [EYE_GLB_NODES.retina],
  },
  {
    // Not from the model: the OCT scan's boundaries round the fovea (createRetinaLayersDraw).
    id: 'retinaLayers',
    default: false,
    nodes: [],
  },
  {
    id: 'ciliary',
    default: true,
    nodes: [EYE_GLB_NODES.ciliary],
  },
  {
    id: 'iris',
    default: true,
    nodes: [EYE_GLB_NODES.iris],
  },
  {
    id: 'lens',
    default: true,
    nodes: [EYE_GLB_NODES.lens],
  },
] as const satisfies readonly EyeSubLayer[];
