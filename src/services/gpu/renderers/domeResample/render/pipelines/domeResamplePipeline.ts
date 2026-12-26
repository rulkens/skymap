import VERTEX from '../../../../shaders/domeResample/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/domeResample/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { DOME_RESAMPLE_LAYOUT } from '../layouts/domeResampleLayout';

export function domeResamplePipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'domeResample-pipeline',
    layout: [DOME_RESAMPLE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    // No blend and no depth: the resample replaces every hdr pixel outright.
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
