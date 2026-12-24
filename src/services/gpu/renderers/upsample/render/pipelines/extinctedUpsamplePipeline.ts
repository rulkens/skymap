import VERTEX from '../../../../shaders/additiveUpsample/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/additiveUpsample/extinctedFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { ADDITIVE_BLEND } from '../../../../lib/blendStates';
import { EXTINCTED_UPSAMPLE_LAYOUT } from '../layouts/extinctedUpsampleLayout';
import { UPSAMPLE_LAYOUT } from '../layouts/upsampleLayout';

/** The plain upsample's blit plus the extinction group at `@group(1)`; same additive blend on colour AND alpha. */
export function extinctedUpsamplePipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'extinctedUpsample-pipeline',
    layout: [UPSAMPLE_LAYOUT, EXTINCTED_UPSAMPLE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
