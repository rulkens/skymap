import { CAMERA_UNIFORM_BYTES } from '../../../../services/gpu/lib/cameraUniforms';

/**
 * `Uniforms` in `shaders/stellarStreams/ribbonPick/io.wesl`, in 4-byte slots after the camera
 * prefix: eye xyz, minHalfWidthPx, then pickBase (u32). The struct's 100 bytes round up to its
 * 16-byte alignment.
 */
export const STELLAR_STREAMS_RIBBON_PICK_UNIFORM_BYTES = 112;
export const RIBBON_EYE_F32 = CAMERA_UNIFORM_BYTES / 4;
export const RIBBON_MIN_HALF_WIDTH_PX_F32 = RIBBON_EYE_F32 + 3;
export const RIBBON_PICK_BASE_F32 = RIBBON_EYE_F32 + 4;
