import type { PipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';

/** A renderer's pipelines by the name its draw functions read them under. */
export type SpecRecord = Readonly<Record<string, PipelineSpec>>;
