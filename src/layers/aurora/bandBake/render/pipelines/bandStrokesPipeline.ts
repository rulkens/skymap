import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/aurora/bandBake/vertexFootprint.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/bandBake/fragmentFootprint.wesl?static';
import { BAND_STROKES_LAYOUT } from '../layouts/bandStrokesLayout';

/** The curtain lines laid down as soft strokes, summed: the fine fluid's dye, and its shear. */
export const BAND_STROKES_PIPELINE: RenderPipelineSpec = {
  label: 'aurora-band-strokes',
  layout: [BAND_STROKES_LAYOUT],
  vertex: { module: VERTEX, entryPoint: 'vs' },
  fragment: {
    module: FRAGMENT,
    entryPoint: 'fs',
    targets: [{ format: 'r16float', blend: ADDITIVE_BLEND }],
  },
};
