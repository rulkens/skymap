import type { EyeCutEdge } from '../cutFace/EyeCutEdge';
import type { EyeSubLayerId } from './EyeSubLayerId';

/** What one eye draw includes; the renderer falls back to `EYE_SUB_LAYERS`' defaults. */
export type EyeDrawFlags = {
  readonly subLayers: Readonly<Record<EyeSubLayerId, boolean>>;
  /** The cut: eye-frame unit normal and offset (mm); the half where dot(normal, p) > offset is
   * removed and the inner walls show (shaders/eye/clip.wesl). Absent or all zero: no cut. */
  readonly clipPlane?: readonly [number, number, number, number];
  /** How the cut's edge reads; absent is rounded. */
  readonly cutEdge?: EyeCutEdge;
  /** Whether the cut's clear sections refract what lies behind them; absent is on. */
  readonly refraction?: boolean;
};
