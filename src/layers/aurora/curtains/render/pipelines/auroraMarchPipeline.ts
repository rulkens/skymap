import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/aurora/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/fragment.wesl?static';
import { AURORA_LAYOUT } from '../layouts/auroraLayout';

/** The fullscreen march, one/one additive: the additive upsample's contract. */
export function auroraMarchPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'aurora-pipeline',
    layout: [AURORA_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
