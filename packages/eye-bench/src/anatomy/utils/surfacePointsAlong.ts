import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';

/** The middle of the part's run that the bands cover: its ends are tendon, apex or a cut end. */
const SPAN: readonly [number, number] = [0.2, 0.8];

/**
 * Points along a tube-shaped part that runs away from `centre` (a muscle, the nerve): `bands`
 * slices of its vertices by distance from `centre`, and in each the vertex nearest the slice's
 * centroid plus the one most opposite it across the tube, so one of the two faces most cameras.
 */
export function surfacePointsAlong(
  parts: readonly EyeMeshPart[],
  centre: Readonly<Vec3>,
  bands: number,
): EyeAnchor[] {
  const points: { part: EyeMeshPart; i: number; d: number }[] = [];
  for (const part of parts) {
    const p = part.positions;
    for (let i = 0; i + 2 < p.length; i += 3) {
      const d = Math.hypot(p[i]! - centre[0], p[i + 1]! - centre[1], p[i + 2]! - centre[2]);
      points.push({ part, i, d });
    }
  }
  if (points.length === 0) throw new Error('surfacePointsAlong: no vertices');
  points.sort((a, b) => a.d - b.d);
  const at = ({ part, i }: (typeof points)[number]): Vec3 => [
    part.positions[i]!,
    part.positions[i + 1]!,
    part.positions[i + 2]!,
  ];
  const anchorOf = (point: (typeof points)[number]): EyeAnchor => ({
    at: at(point),
    normal: [
      point.part.normals[point.i]!,
      point.part.normals[point.i + 1]!,
      point.part.normals[point.i + 2]!,
    ],
  });
  const anchors: EyeAnchor[] = [];
  for (let band = 0; band < bands; band++) {
    const from = SPAN[0] + ((SPAN[1] - SPAN[0]) * band) / bands;
    const to = SPAN[0] + ((SPAN[1] - SPAN[0]) * (band + 1)) / bands;
    const slice = points.slice(Math.floor(from * points.length), Math.ceil(to * points.length));
    const mid = [0, 1, 2].map(
      (k) => slice.reduce((sum, point) => sum + at(point)[k]!, 0) / slice.length,
    );
    const offset = (point: (typeof points)[number]): Vec3 => {
      const q = at(point);
      return [q[0] - mid[0]!, q[1] - mid[1]!, q[2] - mid[2]!];
    };
    const near = slice.reduce((best, point) =>
      Math.hypot(...offset(point)) < Math.hypot(...offset(best)) ? point : best,
    );
    const toward = offset(near);
    const across = (point: (typeof points)[number]): number => {
      const o = offset(point);
      return o[0] * toward[0] + o[1] * toward[1] + o[2] * toward[2];
    };
    const far = slice.reduce((best, point) => (across(point) < across(best) ? point : best));
    anchors.push(anchorOf(near), anchorOf(far));
  }
  return anchors;
}
