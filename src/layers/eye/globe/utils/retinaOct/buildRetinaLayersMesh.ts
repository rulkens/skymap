import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { cross3 } from '../../../../../../packages/shared/src/utils/math/cross3';
import { normalize3 } from '../../../../../../packages/shared/src/utils/math/normalize3';
import { dot3 } from '../../../../../utils/math/dot3';
import type { EyeRetinaLayersMesh } from '../../@types/retinaOct/EyeRetinaLayersMesh';
import type { EyeRetinaOctLayers } from '../../@types/retinaOct/EyeRetinaOctLayers';
import { RETINA_SEMI_AXIS_Z_MM } from '../../data/retinaOct/eyeRetinaEllipsoid.constants';
import { createRetinaPsiOfArc } from './createRetinaPsiOfArc';
import { retinaWallFrame } from './retinaWallFrame';

// Every other scan pixel (20 um): the maps are smoothed over 3 px, so finer adds vertices, not shape.
const STEP_PX = 2;
// The thinnest point's ILM stands this far into the vitreous, so the smooth retina mesh never
// covers the measured surface (it would bury the pit) and the two never share a depth.
const ILM_LIFT_MM = 0.003;
const UM_PER_MM = 1000;
// Headroom on the meridian table: near the pole psi is about arc / the polar semi-axis.
const PSI_TABLE_HEADROOM = 2;

const minus = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const scaled = (v: Readonly<Vec3>, factor: number): Vec3 => [
  v[0] * factor,
  v[1] * factor,
  v[2] * factor,
];

/**
 * The OCT patch as a solid at true scale on the model's retina: each boundary map a surface, the
 * choroid the scan volume holds under BM a slab below them, the four sides closed by walls, a band code pair per vertex (`EyeRetinaLayersMesh`). Placed as the
 * retina relief bake lays the pit: its centre on the map fovea, scan px out along geodesic polar
 * coordinates (+x nasal = eye +x, low B-scan = eye +y), depth along the wall's normal, Bruch's
 * membrane parallel to the smooth wall (the scan's own bow cancels).
 */
export function buildRetinaLayersMesh({ oct, codes }: EyeRetinaOctLayers): EyeRetinaLayersMesh {
  const { width, height, names, codesPerRow } = oct.layers;
  const boundaryCount = names.length;
  const pixelCount = width * height;
  const bmAt = (boundaryCount - 1) * pixelCount;
  const pxMm = oct.umPerPx / UM_PER_MM;
  const codeMm = oct.umPerRow / codesPerRow / UM_PER_MM;
  const [pitX, pitY] = oct.pitCentrePx;
  const samplesOf = (size: number): number[] => {
    const samples = Array.from({ length: Math.ceil(size / STEP_PX) }, (_, i) => i * STEP_PX);
    if (samples.at(-1) !== size - 1) samples.push(size - 1);
    return samples;
  };
  const columns = samplesOf(width);
  const rows = samplesOf(height);
  const gridOf = (row: number, column: number): number => row * columns.length + column;
  const pixelOf = (g: number): number =>
    rows[Math.floor(g / columns.length)]! * width + columns[g % columns.length]!;
  const gridCount = columns.length * rows.length;

  let thinnest = Infinity;
  for (let pixel = 0; pixel < pixelCount; pixel++) {
    thinnest = Math.min(thinnest, codes[bmAt + pixel]! - codes[pixel]!);
  }
  const bmDepthMm = thinnest * codeMm - ILM_LIFT_MM;

  const farthestMm =
    Math.hypot(Math.max(pitX, width - 1 - pitX), Math.max(pitY, height - 1 - pitY)) * pxMm;
  const psiOfArc = createRetinaPsiOfArc((PSI_TABLE_HEADROOM * farthestMm) / RETINA_SEMI_AXIS_Z_MM);
  const frames = Array.from({ length: gridCount }, (_, g) => {
    const eastMm = (columns[g % columns.length]! - pitX) * pxMm;
    const northMm = -(rows[Math.floor(g / columns.length)]! - pitY) * pxMm;
    return retinaWallFrame(psiOfArc(Math.hypot(eastMm, northMm)), Math.atan2(northMm, eastMm));
  });
  const measured = Array.from({ length: boundaryCount }, (_, k) =>
    frames.map(({ pointMm, inward }, g): Vec3 => {
      const pixel = pixelOf(g);
      const aboveWallMm =
        (codes[bmAt + pixel]! - codes[k * pixelCount + pixel]!) * codeMm - bmDepthMm;
      return [
        pointMm[0] + inward[0] * aboveWallMm,
        pointMm[1] + inward[1] * aboveWallMm,
        pointMm[2] + inward[2] * aboveWallMm,
      ];
    }),
  );
  // The volume's last row under BM: the choroid's floor, parallel to BM.
  const choroidMm = ((oct.volume.dims[2] - 1 - oct.volume.bmFlatRow) * oct.umPerRow) / UM_PER_MM;
  const boundaries = [
    ...measured,
    measured.at(-1)!.map((point, g) => minus(point, scaled(frames[g]!.inward, choroidMm))),
  ];
  const outside = boundaries.length - 1;

  const sides = [
    columns.map((_, column) => gridOf(0, column)),
    columns.map((_, column) => gridOf(rows.length - 1, column)),
    rows.map((_, row) => gridOf(row, 0)),
    rows.map((_, row) => gridOf(row, columns.length - 1)),
  ];
  const sideSamples = 2 * (columns.length + rows.length);
  const vertexCount = boundaries.length * gridCount + sideSamples * 2 * outside;
  const quadCount =
    boundaries.length * (columns.length - 1) * (rows.length - 1) +
    (sideSamples - sides.length) * outside;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const bands = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(quadCount * 6);
  let vertexAt = 0;
  let indexAt = 0;
  const pushVertex = (
    point: Vec3,
    normal: Vec3,
    front: number,
    back: number,
    wall: number,
  ): void => {
    positions.set(point, vertexAt * 3);
    normals.set(normal, vertexAt * 3);
    bands.set([front, back, wall], vertexAt * 3);
    vertexAt++;
  };
  const pushQuad = (a: number, b: number, c: number, d: number): void => {
    indices.set([a, b, c, a, c, d], indexAt);
    indexAt += 6;
  };

  boundaries.forEach((points, k) => {
    const first = vertexAt;
    points.forEach((point, g) => {
      const row = Math.floor(g / columns.length);
      const column = g % columns.length;
      const across = minus(
        points[gridOf(row, Math.min(column + 1, columns.length - 1))]!,
        points[gridOf(row, Math.max(column - 1, 0))]!,
      );
      const along = minus(
        points[gridOf(Math.min(row + 1, rows.length - 1), column)]!,
        points[gridOf(Math.max(row - 1, 0), column)]!,
      );
      const normal = normalize3(cross3(across, along));
      const up = dot3(normal, frames[g]!.inward) >= 0 ? normal : scaled(normal, -1);
      pushVertex(point, up, k === 0 ? outside : k - 1, k, 0);
    });
    for (let row = 0; row + 1 < rows.length; row++) {
      for (let column = 0; column + 1 < columns.length; column++) {
        const g = first + gridOf(row, column);
        pushQuad(g, g + 1, g + 1 + columns.length, g + columns.length);
      }
    }
  });

  // A wall's normal runs across its edge, out of the patch.
  const centre = frames[gridOf(rows.length >> 1, columns.length >> 1)]!.pointMm;
  for (const side of sides) {
    const outward = side.map((g, i) => {
      const tangent = minus(
        frames[side[Math.min(i + 1, side.length - 1)]!]!.pointMm,
        frames[side[Math.max(i - 1, 0)]!]!.pointMm,
      );
      const normal = normalize3(cross3(tangent, frames[g]!.inward));
      return dot3(normal, minus(frames[g]!.pointMm, centre)) >= 0 ? normal : scaled(normal, -1);
    });
    for (let k = 0; k < outside; k++) {
      const first = vertexAt;
      side.forEach((g, i) => {
        pushVertex(boundaries[k]![g]!, outward[i]!, outside, k, 1);
        pushVertex(boundaries[k + 1]![g]!, outward[i]!, outside, k, 1);
      });
      for (let i = 0; i + 1 < side.length; i++) {
        const top = first + 2 * i;
        pushQuad(top, top + 2, top + 3, top + 1);
      }
    }
  }
  return { part: { positions, normals, indices }, bands, bmBelowWallMm: bmDepthMm };
}
