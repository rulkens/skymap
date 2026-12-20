import type { BindGroupLayoutSpec } from './BindGroupLayoutSpec';

export type PipelineLayoutSpec = 'auto' | readonly BindGroupLayoutSpec[];
