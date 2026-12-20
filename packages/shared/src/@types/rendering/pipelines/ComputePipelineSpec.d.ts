import type { PipelineLayoutSpec } from './PipelineLayoutSpec';
import type { StageSpec } from './StageSpec';

export type ComputePipelineSpec = {
  readonly label: string;
  readonly layout: PipelineLayoutSpec;
  readonly compute: StageSpec;
};
