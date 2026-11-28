import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** The bench's orbit pose round its target, as its URL spells it
 * (`?yaw=&pitch=&roll=&dist=&tx=&ty=&tz=`). With the roll it spells any camera, so the site arm
 * hands over to it from wherever it stands. */
export type BenchPose = {
  /** About +y; 0 looks straight into the eye, positive swings the camera toward +x. */
  readonly yawDeg: number;
  /** Positive lifts the camera above the optical axis. */
  readonly pitchDeg: number;
  /** About the view axis, off the +y-up picture; positive turns the picture clockwise. No
   * gesture of this arm changes it: it arrives from a site's heading and leaves by a flight. */
  readonly rollDeg: number;
  /** From the target, millimetres. */
  readonly distMm: number;
  /** The target's offset from the eye centre, eye-frame mm; the right button pans it. */
  readonly panMm: Vec3;
};
