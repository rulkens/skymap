import type { EyeSurface } from '../../@types/geometry/EyeSurface';

/** The ciliary processes' coordinates per vertex, for vertexCiliary.wesl: (mm above the processes'
 * floor, mm behind the iris root, 0), surfaces in `mergeMeshParts` order. ciliary_body.py writes them
 * as the uv; glTF stores v flipped (1 - v), which this undoes. */
export function ciliaryProcessCoords(surfaces: readonly EyeSurface[]): Float32Array {
  const coords = new Float32Array(surfaces.reduce((sum, surface) => sum + surface.positions.length, 0));
  let at = 0;
  for (const { node, uvs, positions } of surfaces) {
    if (uvs === null) throw new Error(`ciliaryProcessCoords: '${node}' has no uv; rebuild the eye model`);
    for (let v = 0; v < positions.length / 3; v++, at += 3) {
      coords[at] = uvs[2 * v]!;
      coords[at + 1] = 1 - uvs[2 * v + 1]!;
    }
  }
  return coords;
}
