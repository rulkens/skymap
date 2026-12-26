import type { ComputePipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { SpecRecord } from './SpecRecord';

/** `S`'s pipelines once compiled, each key holding the pipeline kind its spec describes. */
export type PipelinesOf<S extends SpecRecord> = {
  readonly [K in keyof S]: S[K] extends ComputePipelineSpec
    ? GPUComputePipeline
    : GPURenderPipeline;
};
