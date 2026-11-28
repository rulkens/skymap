import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import {
  APPARENT_POINT_ITERATIONS,
  AQUEOUS_INDEX,
  CORNEA_EQUIVALENT_RADIUS_MM as RADIUS,
} from '../data/anatomy.constants';

const CENTRE: Vec3 = [0, 0, -RADIUS];
const sub = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Readonly<Vec3>): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** The sphere point at the smaller root of `from + t * dir`: the near entry of a ray from outside,
 * the exit behind a point inside. Null on a miss. */
function sphereHit(from: Readonly<Vec3>, dir: Readonly<Vec3>): Vec3 | null {
  const local = sub(from, CENTRE);
  const halfB = dot(local, dir);
  const disc = halfB * halfB - (dot(local, local) - RADIUS * RADIUS);
  if (disc < 0) return null;
  const t = -halfB - Math.sqrt(disc);
  return [from[0] + t * dir[0], from[1] + t * dir[1], from[2] + t * dir[2]];
}

/**
 * Where a point behind the cornea appears from `camera`: the point on the cornea's equivalent
 * sphere where the camera's ray, refracted into the aqueous, reaches `target`. Fixed point: send
 * the ray through the current guess, then trace back from the target along the refracted
 * direction to the sphere. Without it a pupil-edge dot sits inside the dark of the pupil, which
 * the cornea magnifies and shifts.
 */
export function apparentThroughCornea(camera: Readonly<Vec3>, target: Readonly<Vec3>): Vec3 {
  let point = sphereHit(camera, unit(sub(target, camera))) ?? [0, 0, 0];
  const eta = 1 / AQUEOUS_INDEX;
  for (let i = 0; i < APPARENT_POINT_ITERATIONS; i++) {
    const outward = unit(sub(point, CENTRE));
    const incident = unit(sub(point, camera));
    const cosIncident = -dot(incident, outward);
    const bend =
      eta * cosIncident - Math.sqrt(Math.max(1 - eta * eta * (1 - cosIncident * cosIncident), 0));
    const refracted: Vec3 = [
      eta * incident[0] + bend * outward[0],
      eta * incident[1] + bend * outward[1],
      eta * incident[2] + bend * outward[2],
    ];
    const next = sphereHit(target, refracted);
    if (next === null) break;
    point = next;
  }
  return point;
}
