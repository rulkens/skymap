import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { cross3 } from '../../../../../../packages/shared/src/utils/math/cross3';
import { normalize3 } from '../../../../../../packages/shared/src/utils/math/normalize3';
import { dot3 } from '../../../../../utils/math/dot3';
import type { EyeRetinaLayersMesh } from '../../@types/retinaOct/EyeRetinaLayersMesh';
import type { EyeRetinaOctLayers } from '../../@types/retinaOct/EyeRetinaOctLayers';
import { createRetinaPsiOfArc } from './createRetinaPsiOfArc';
import { retinaWallFrame } from './retinaWallFrame';

// About two scan pixels (20 um) per ring and between spokes at the rim: the maps are smoothed over
// 3 px, so finer adds vertices, not shape.
const RING_STEP_MM = 0.02;
const SPOKES = 360;
const UM_PER_MM = 1000;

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
const smoothstep = (low: number, high: number, x: number): number => {
  const t = Math.min(Math.max((x - low) / (high - low), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * The OCT patch as a solid at true scale seated in the model's retina: a disc of `radiusMm` round
 * the pit, each boundary map a surface, the choroid the scan volume holds under BM a slab below
 * them, the rim closed by a wall, a band code pair per vertex (`EyeRetinaLayersMesh`). Laid as the
 * relief bake lays the pit: its centre on the map fovea, scan px out along geodesic polar
 * coordinates (+x nasal = eye +x, low B-scan = eye +y), depth along the wall's normal, BM parallel
 * to the wall at the rim's mean thickness under it, so the rim's ILM is the wall on average; over
 * the outer `blendMm` it eases to `rimTuckMm` under the wall, where the retina mesh takes over.
 */
export function buildRetinaLayersMesh(
  { oct, codes }: EyeRetinaOctLayers,
  radiusMm: number,
  blendMm: number,
  rimTuckMm: number,
): EyeRetinaLayersMesh {
  const { width, height, names, codesPerRow } = oct.layers;
  const boundaryCount = names.length;
  const pixelCount = width * height;
  const pxMm = oct.umPerPx / UM_PER_MM;
  const codeMm = oct.umPerRow / codesPerRow / UM_PER_MM;
  const [pitX, pitY] = oct.pitCentrePx;
  // Bilinear in the boundary maps, rows of the scan going toward eye -y.
  const codeAt = (k: number, eastMm: number, northMm: number): number => {
    const x = Math.min(Math.max(pitX + eastMm / pxMm, 0), width - 1);
    const y = Math.min(Math.max(pitY - northMm / pxMm, 0), height - 1);
    const x0 = Math.min(Math.floor(x), width - 2);
    const y0 = Math.min(Math.floor(y), height - 2);
    const fx = x - x0;
    const fy = y - y0;
    const at = (dx: number, dy: number) => codes[k * pixelCount + (y0 + dy) * width + x0 + dx]!;
    return (
      (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy
    );
  };

  // Vertex 0 is the pit, then ring by ring (from 1), spoke by spoke.
  const rings = Math.max(1, Math.round(radiusMm / RING_STEP_MM));
  const gridCount = 1 + rings * SPOKES;
  const gridOf = (ring: number, spoke: number): number =>
    ring === 0 ? 0 : 1 + (ring - 1) * SPOKES + (((spoke % SPOKES) + SPOKES) % SPOKES);
  const polar = Array.from({ length: gridCount }, (_, g) => {
    if (g === 0) return { arcMm: 0, phi: 0 };
    return {
      arcMm: (Math.ceil(g / SPOKES) * radiusMm) / rings,
      phi: (((g - 1) % SPOKES) * 2 * Math.PI) / SPOKES,
    };
  });
  const lateral = polar.map(({ arcMm, phi }) => [arcMm * Math.cos(phi), arcMm * Math.sin(phi)]);
  const thicknessMm = (g: number): number =>
    (codeAt(boundaryCount - 1, lateral[g]![0]!, lateral[g]![1]!) -
      codeAt(0, lateral[g]![0]!, lateral[g]![1]!)) *
    codeMm;
  let rimSum = 0;
  for (let spoke = 0; spoke < SPOKES; spoke++) rimSum += thicknessMm(gridOf(rings, spoke));
  const bmDepthMm = rimSum / SPOKES;

  const psiOfArc = createRetinaPsiOfArc(radiusMm);
  const frames = polar.map(({ arcMm, phi }) => retinaWallFrame(psiOfArc(arcMm), phi));
  const measured = Array.from({ length: boundaryCount }, (_, k) =>
    frames.map(({ pointMm, inward }, g): Vec3 => {
      const [eastMm, northMm] = lateral[g]!;
      const bmCode = codeAt(boundaryCount - 1, eastMm!, northMm!);
      const measuredMm = (bmCode - codeAt(k, eastMm!, northMm!)) * codeMm - bmDepthMm;
      const rim = k === 0 ? smoothstep(radiusMm - blendMm, radiusMm, polar[g]!.arcMm) : 0;
      const aboveWallMm = measuredMm * (1 - rim) - rimTuckMm * rim;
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

  const trianglesPerSurface = SPOKES + (rings - 1) * SPOKES * 2;
  const vertexCount = boundaries.length * gridCount + SPOKES * 2 * outside;
  const triangleCount = boundaries.length * trianglesPerSurface + SPOKES * 2 * outside;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const bands = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(triangleCount * 3);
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
  const pushTriangle = (a: number, b: number, c: number): void => {
    indices.set([a, b, c], indexAt);
    indexAt += 3;
  };

  boundaries.forEach((points, k) => {
    const first = vertexAt;
    points.forEach((point, g) => {
      let normal = frames[0]!.inward;
      if (g > 0) {
        const ring = Math.ceil(g / SPOKES);
        const spoke = (g - 1) % SPOKES;
        const along = minus(
          points[gridOf(Math.min(ring + 1, rings), spoke)]!,
          points[gridOf(ring - 1, spoke)]!,
        );
        const around = minus(points[gridOf(ring, spoke + 1)]!, points[gridOf(ring, spoke - 1)]!);
        normal = normalize3(cross3(along, around));
      }
      const up = dot3(normal, frames[g]!.inward) >= 0 ? normal : scaled(normal, -1);
      pushVertex(point, up, k === 0 ? outside : k - 1, k, 0);
    });
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      pushTriangle(first, first + gridOf(1, spoke), first + gridOf(1, spoke + 1));
      for (let ring = 1; ring < rings; ring++) {
        const a = first + gridOf(ring, spoke);
        const b = first + gridOf(ring + 1, spoke);
        const c = first + gridOf(ring + 1, spoke + 1);
        const d = first + gridOf(ring, spoke + 1);
        pushTriangle(a, b, c);
        pushTriangle(a, c, d);
      }
    }
  });

  // The rim's wall, its normal across the rim, out of the patch.
  const rim = Array.from({ length: SPOKES }, (_, spoke) => gridOf(rings, spoke));
  const outward = rim.map((g, spoke) => {
    const tangent = minus(
      frames[gridOf(rings, spoke + 1)]!.pointMm,
      frames[gridOf(rings, spoke - 1)]!.pointMm,
    );
    const normal = normalize3(cross3(tangent, frames[g]!.inward));
    return dot3(normal, minus(frames[g]!.pointMm, frames[0]!.pointMm)) >= 0
      ? normal
      : scaled(normal, -1);
  });
  for (let k = 0; k < outside; k++) {
    const first = vertexAt;
    rim.forEach((g, spoke) => {
      pushVertex(boundaries[k]![g]!, outward[spoke]!, outside, k, 1);
      pushVertex(boundaries[k + 1]![g]!, outward[spoke]!, outside, k, 1);
    });
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const top = first + 2 * spoke;
      const next = first + 2 * ((spoke + 1) % SPOKES);
      pushTriangle(top, next, next + 1);
      pushTriangle(top, next + 1, top + 1);
    }
  }
  return { part: { positions, normals, indices }, bands, bmBelowWallMm: bmDepthMm };
}
