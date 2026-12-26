import VERTEX from '../../../../shaders/domeResample/vertex.wesl?static';
import FRAGMENT_OCCLUSION from '../../../../shaders/domeResample/fragmentOcclusion.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { DOME_RESAMPLE_OCCLUSION_LAYOUT } from '../layouts/domeResampleOcclusionLayout';

export function domeResampleOcclusionPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'domeResample-occlusion-pipeline',
    layout: [DOME_RESAMPLE_OCCLUSION_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT_OCCLUSION,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
