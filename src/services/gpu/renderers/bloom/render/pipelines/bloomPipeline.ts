import VERTEX from '../../../../shaders/bloom/vertex.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BloomPipelineOptions } from '../../../../../../@types/rendering/BloomPipelineOptions';
import { BLOOM_STAGES } from '../../data/bloomStages.constants';
import { BLOOM_LAYOUT } from '../layouts/bloomLayout';

export function bloomPipeline(opts: BloomPipelineOptions): RenderPipelineSpec {
  const { fragment, blend } = BLOOM_STAGES[opts.stage];
  const target: GPUColorTargetState = blend
    ? { format: opts.targetFormat, blend }
    : { format: opts.targetFormat };
  return {
    label: `bloom-${opts.stage}-pipeline`,
    layout: [BLOOM_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: { module: fragment, entryPoint: 'fs', targets: [target] },
    primitive: { topology: 'triangle-list' },
  };
}
