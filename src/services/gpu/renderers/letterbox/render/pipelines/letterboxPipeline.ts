import VERTEX from '../../../../shaders/letterbox/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/letterbox/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';

export function letterboxPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'letterbox-pipeline',
    layout: [],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
