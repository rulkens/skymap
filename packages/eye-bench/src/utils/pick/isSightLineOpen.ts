import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import { EYE_CENTRE_MM, GLOBE_RADIUS_MM, SIGHT_STEP_MM } from '../../data/eyeBench.constants';

/**
 * Whether `to` can be seen from `from` along a straight line. The sclera is the shell
 * `openings.shellRadiiMm` gives per polar angle, open in the cornea's cone; the iris is the pupil
 * plane outside the pupil, inside the shell; both are open where the cut removed them. The line is
 * stepped through the globe, since the shell is no sphere (11.2 mm out by the limbus, 12.3 at the
 * equator). Refraction and the muscles are ignored; a point on the pupil plane is not hidden by it.
 */
export function isSightLineOpen(
  from: Readonly<Vec3>,
  to: Readonly<Vec3>,
  openings: EyeOpenings,
): boolean {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
  const at = (t: number): Vec3 => [from[0] + t * d[0], from[1] + t * d[1], from[2] + t * d[2]];
  const [nx, ny, nz, offset] = openings.clipPlane;
  const cutAway = (p: Vec3): boolean => nx * p[0] + ny * p[1] + nz * p[2] > offset;
  const radii = openings.shellRadiiMm;
  /** The shell's radius in the direction of `p`, NaN in the cornea's cone. */
  const shellAt = (p: Vec3): number => {
    const z = p[2] - EYE_CENTRE_MM[2];
    const r = Math.hypot(p[0] - EYE_CENTRE_MM[0], p[1] - EYE_CENTRE_MM[1], z);
    const polar = r > 0 ? Math.acos(z / r) : 0;
    return radii[Math.min(radii.length - 1, Math.floor((polar / Math.PI) * radii.length))]!;
  };
  // The cornea's cone counts as inside, so crossing into it from the shell is no edge.
  const isInside = (p: Vec3): boolean => {
    const shell = shellAt(p);
    const r = Math.hypot(p[0] - EYE_CENTRE_MM[0], p[1] - EYE_CENTRE_MM[1], p[2] - EYE_CENTRE_MM[2]);
    return r < (Number.isNaN(shell) ? GLOBE_RADIUS_MM : shell);
  };

  // The part of the segment inside the globe's sphere, which holds the whole shell.
  const oc = [from[0] - EYE_CENTRE_MM[0], from[1] - EYE_CENTRE_MM[1], from[2] - EYE_CENTRE_MM[2]];
  const a = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const halfB = oc[0]! * d[0] + oc[1]! * d[1] + oc[2]! * d[2];
  const disc = halfB ** 2 - a * (oc[0]! ** 2 + oc[1]! ** 2 + oc[2]! ** 2 - GLOBE_RADIUS_MM ** 2);
  if (disc > 0) {
    const t0 = Math.max(0, (-halfB - Math.sqrt(disc)) / a);
    const t1 = Math.min(1, (-halfB + Math.sqrt(disc)) / a);
    const steps = Math.ceil(((t1 - t0) * Math.sqrt(a)) / SIGHT_STEP_MM);
    let wasInside: boolean | null = null;
    let wasOpen = false;
    for (let i = 0; i <= steps && t0 < t1; i++) {
      const p = at(t0 + ((t1 - t0) * i) / steps);
      const inside = isInside(p);
      const open = Number.isNaN(shellAt(p)) || cutAway(p);
      if (wasInside !== null && inside !== wasInside && !open && !wasOpen) return false;
      wasInside = inside;
      wasOpen = open;
    }
  }

  const z = openings.pupilZMm;
  if ((from[2] - z) * (to[2] - z) < 0) {
    const p = at((z - from[2]) / d[2]);
    const onIris = Math.hypot(p[0], p[1]) >= openings.pupilRadiusMm;
    if (onIris && isInside(p) && !cutAway(p)) return false;
  }
  return true;
}
