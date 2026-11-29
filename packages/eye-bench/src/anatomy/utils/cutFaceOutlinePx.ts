import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import { EYE_CENTRE_MM, GLOBE_RADIUS_MM } from '../../data/eyeBench.constants';
import { projectToPx } from './projectToPx';

/** Enough points that the outline's chords stay within a pixel of the projected circle's edge. */
const OUTLINE_POINTS = 32;

/** The cut face's outline on screen: the circle where the cut plane meets the globe, projected.
 * Null when there is no cut, the plane misses the globe, the camera is on the kept side (the face
 * looks away from it) or part of the circle is behind the camera. Convex, as a circle's image is. */
export function cutFaceOutlinePx(
  viewProj: Float32Array,
  clipPlane: EyeOpenings['clipPlane'],
  cameraMm: Readonly<Vec3>,
  width: number,
  height: number,
): [number, number][] | null {
  const [nx, ny, nz, offset] = clipPlane;
  if (nx * cameraMm[0] + ny * cameraMm[1] + nz * cameraMm[2] <= offset) return null;
  const off = offset - (nx * EYE_CENTRE_MM[0] + ny * EYE_CENTRE_MM[1] + nz * EYE_CENTRE_MM[2]);
  if (Math.abs(off) >= GLOBE_RADIUS_MM) return null;
  const radius = Math.sqrt(GLOBE_RADIUS_MM ** 2 - off ** 2);
  const cross = (a: Readonly<Vec3>): Vec3 => [
    ny * a[2] - nz * a[1],
    nz * a[0] - nx * a[2],
    nx * a[1] - ny * a[0],
  ];
  // Two unit vectors in the plane: an axis the normal is not along, crossed with it, and again.
  const seed = cross(Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
  const size = Math.hypot(seed[0], seed[1], seed[2]);
  const u: Vec3 = [seed[0] / size, seed[1] / size, seed[2] / size];
  const v = cross(u);
  const outline: [number, number][] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const c = radius * Math.cos((2 * Math.PI * i) / OUTLINE_POINTS);
    const s = radius * Math.sin((2 * Math.PI * i) / OUTLINE_POINTS);
    const at: Vec3 = [
      EYE_CENTRE_MM[0] + off * nx + c * u[0] + s * v[0],
      EYE_CENTRE_MM[1] + off * ny + c * u[1] + s * v[1],
      EYE_CENTRE_MM[2] + off * nz + c * u[2] + s * v[2],
    ];
    const px = projectToPx(viewProj, at, width, height);
    if (px === null) return null;
    outline.push(px);
  }
  return outline;
}
