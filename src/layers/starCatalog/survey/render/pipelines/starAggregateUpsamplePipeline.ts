import VERTEX from '../../../../../services/gpu/shaders/starAggregateUpsample/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/starAggregateUpsample/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { UPSAMPLE_LAYOUT } from '../../../../../services/gpu/renderers/upsample/render/layouts/upsampleLayout';

// Additive on colour AND alpha, matching the aggregate stream's own blend byte for byte: the
// knee'd value is added to HDR exactly as if the aggregate glows had been knee'd and drawn into it.
export function starAggregateUpsamplePipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'starAggregateUpsample-pipeline',
    layout: [UPSAMPLE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
