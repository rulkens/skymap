import VERTEX from '../../../../shaders/additiveUpsample/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/additiveUpsample/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { ADDITIVE_BLEND } from '../../../../lib/blendStates';
import { UPSAMPLE_LAYOUT } from '../layouts/upsampleLayout';

// The blend is additive on colour AND alpha because the offscreen holds a per-fragment sum;
// any other blend breaks the equivalence with drawing every contributor straight into HDR.
export function additiveUpsamplePipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'additiveUpsample-pipeline',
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
