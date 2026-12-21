import VERTEX from '../../../../../services/gpu/shaders/aurora/bandPreview/vertexStrip.wesl?static';

/** `Preview`'s layout, computed from the shader the GPU compiles. */
export const BAND_PREVIEW_UNIFORMS = VERTEX.structs.Preview.uniform;
