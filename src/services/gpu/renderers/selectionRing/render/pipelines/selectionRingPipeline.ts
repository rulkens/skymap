/** selectionRingPipeline: the ring as a premultiplied-OVER UI overlay (at alpha 0 it fully reveals the swap chain). */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SelectionRingPipelineOptions } from '../../@types/SelectionRingPipelineOptions';
import VERTEX from '../../../../shaders/selectionRing/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/selectionRing/fragment.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../lib/blendStates';
import { SELECTION_RING_LAYOUT } from '../layouts/selectionRingLayout';

export function selectionRingPipeline(opts: SelectionRingPipelineOptions): RenderPipelineSpec {
  return {
    label: 'selection-ring-pipeline',
    layout: [SELECTION_RING_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
