import type { FieldLayout } from '../../../packages/shared/src/@types/rendering/pipelines/FieldLayout';

/** A WGSL type laid out at offset 0, with the alignment its container places it by. */
export type LaidType = { align: number; layout: FieldLayout };
