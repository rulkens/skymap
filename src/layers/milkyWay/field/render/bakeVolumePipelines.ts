/** The one-shot bake kernel as data; the label and shader vary per baked volume. */
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

export function bakeVolumePipeline(label: string, shader: ShaderSource): ComputePipelineSpec {
  return {
    label: `${label}BakePipe`,
    layout: 'auto',
    compute: { module: shader, entryPoint: 'cs' },
  };
}
