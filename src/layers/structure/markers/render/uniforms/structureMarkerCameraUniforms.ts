import HALO from '../../../../../services/gpu/shaders/structureMarker/halo.wesl?static';

/** `CameraUniforms`' layout (`@group(0)`), computed from the shader the GPU compiles; halo, ring and ring-pick share it. */
export const MARKER_CAMERA_UNIFORMS = HALO.structs.CameraUniforms.uniform;
