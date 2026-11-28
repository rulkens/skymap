import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** The camera rebased into the eye frame (millimetres) by whoever hosts the renderer. */
export type EyeView = {
  /** Eye millimetres to clip space, column-major. */
  readonly viewProj: Float32Array;
  readonly cameraPosMm: Vec3;
  /** Pupil radius in mm, measured at the iris (not as seen through the cornea). */
  readonly pupilRadiusMm: number;
};
