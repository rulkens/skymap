import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** The bench's orbit pose round its target, as its URL spells it (`?yaw=&pitch=&dist=&tx=&ty=&tz=`). */
export type BenchPose = {
  /** About +y; 0 looks straight into the eye, positive swings the camera toward +x. */
  readonly yawDeg: number;
  /** Positive lifts the camera above the optical axis. */
  readonly pitchDeg: number;
  /** From the target, millimetres. */
  readonly distMm: number;
  /** The target's offset from the eye centre, eye-frame mm; the right button pans it. */
  readonly panMm: Vec3;
};
