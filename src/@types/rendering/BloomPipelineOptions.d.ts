import type { BloomStage } from './BloomStage';
import type { TargetFormatOptions } from './TargetFormatOptions';

export type BloomPipelineOptions = TargetFormatOptions & { readonly stage: BloomStage };
