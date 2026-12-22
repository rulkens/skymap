import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { BAND_PREVIEW_LINE_SET_UNIFORMS } from '../render/uniforms/bandPreviewLineSetUniforms';

/** `LineSet`'s fields (`shaders/aurora/bandPreview/io.wesl` says what each is). */
export type BandPreviewLineSetValues = UniformValues<typeof BAND_PREVIEW_LINE_SET_UNIFORMS>;
