import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';

/** `createLabelRenderer`'s options. Labels are a post-tone-map overlay, so `targetFormat` is the swap format. */
export type LabelRendererOptions = {
  readonly targetFormat: GPUTextureFormat;
  readonly atlases: LoadedFontAtlases;
};
