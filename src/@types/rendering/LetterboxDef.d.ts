import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';

/** Letterbox: one pipeline, no bindings, nothing on the GPU but the pipeline. */
export type LetterboxDef = RendererDef<{ bars: RenderPipelineSpec }, Record<string, never>>;
