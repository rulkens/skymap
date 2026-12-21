import { CAMERA_UNIFORM_BYTES } from '../../../../services/gpu/lib/cameraUniforms';

/**
 * `Uniforms` in `shaders/stellarStreams/streaks/io.wesl`, in f32 indices after the camera prefix:
 * eye xyz, then intensity, sizeScale, stretch, minPx, timeSec, flow, focusedStream, recede and
 * focusBoost. 128 bytes, already a multiple of the struct's 16-byte alignment.
 */
export const STELLAR_STREAMS_UNIFORM_BYTES = 128;
export const STREAMS_EYE_F32 = CAMERA_UNIFORM_BYTES / 4;
export const STREAMS_INTENSITY_F32 = STREAMS_EYE_F32 + 3;
export const STREAMS_SIZE_SCALE_F32 = STREAMS_INTENSITY_F32 + 1;
export const STREAMS_STRETCH_F32 = STREAMS_INTENSITY_F32 + 2;
export const STREAMS_MIN_PX_F32 = STREAMS_INTENSITY_F32 + 3;
export const STREAMS_TIME_SEC_F32 = STREAMS_INTENSITY_F32 + 4;
export const STREAMS_FLOW_F32 = STREAMS_INTENSITY_F32 + 5;
export const STREAMS_FOCUSED_STREAM_F32 = STREAMS_INTENSITY_F32 + 6;
export const STREAMS_RECEDE_F32 = STREAMS_INTENSITY_F32 + 7;
export const STREAMS_FOCUS_BOOST_F32 = STREAMS_INTENSITY_F32 + 8;
