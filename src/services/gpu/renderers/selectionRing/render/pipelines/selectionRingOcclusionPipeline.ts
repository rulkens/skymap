/** selectionRingOcclusionPipeline: the same ring geometry with the fragment attenuated where foreground bodies already cover the background (group 1 = the shared coverage joint). */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SelectionRingPipelineOptions } from '../../@types/SelectionRingPipelineOptions';
import VERTEX from '../../../../shaders/selectionRing/vertex.wesl?static';
import FRAGMENT_OCCLUDE from '../../../../shaders/selectionRing/fragmentOcclude.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../lib/blendStates';
import { OCCLUSION_COVERAGE_LAYOUT } from '../../../labels/occlusionCoverageGroup';
import { SELECTION_RING_LAYOUT } from '../layouts/selectionRingLayout';

export function selectionRingOcclusionPipeline(
  opts: SelectionRingPipelineOptions,
): RenderPipelineSpec {
  return {
    label: 'selection-ring-pipeline-occlude',
    layout: [SELECTION_RING_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT_OCCLUDE,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
