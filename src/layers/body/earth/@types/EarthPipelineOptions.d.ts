import type { EarthRendererOptions } from './EarthRendererOptions';

/** `earthPipeline`'s options: the renderer's, plus the cull variant. */
export type EarthPipelineOptions = EarthRendererOptions & { readonly cullMode: GPUCullMode };
