import type { UniformValues } from '../../../body/@types/UniformValues';
import type { BAND_PREVIEW_UNIFORMS } from '../render/uniforms/bandPreviewUniforms';

/** `Preview`'s fields (`shaders/aurora/bandPreview/io.wesl` says what each is). */
export type BandPreviewUniformValues = UniformValues<typeof BAND_PREVIEW_UNIFORMS>;
