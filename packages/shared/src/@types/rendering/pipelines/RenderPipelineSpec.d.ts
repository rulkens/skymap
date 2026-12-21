import type { PipelineLayoutSpec } from './PipelineLayoutSpec';
import type { StageSpec } from './StageSpec';

export type RenderPipelineSpec = Omit<
  GPURenderPipelineDescriptor,
  'layout' | 'vertex' | 'fragment'
> & {
  readonly label: string;
  readonly layout: PipelineLayoutSpec;
  readonly vertex: StageSpec & { readonly buffers?: readonly GPUVertexBufferLayout[] };
  readonly fragment?: StageSpec & { readonly targets: readonly (GPUColorTargetState | null)[] };
};
