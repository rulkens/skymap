import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';

/** A mesh's triangles in two: first those whose every corner passes `inFirst` (mm), so a ring of
 * quads splits whole along a ring of vertices rather than zigzagging through its diagonals. Both
 * halves keep the whole vertex arrays; only the indices are split. */
export function splitTriangles(
  part: EyeMeshPart,
  inFirst: (x: number, y: number, z: number) => boolean,
): readonly [EyeMeshPart, EyeMeshPart] {
  const { positions, indices } = part;
  const passes = (corner: number): boolean =>
    inFirst(positions[3 * corner]!, positions[3 * corner + 1]!, positions[3 * corner + 2]!);
  const halves: [number[], number[]] = [[], []];
  for (let i = 0; i < indices.length; i += 3) {
    const corners = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    halves[corners.every(passes) ? 0 : 1].push(...corners);
  }
  const half = (triangles: number[]): EyeMeshPart => ({
    positions,
    normals: part.normals,
    indices: Uint32Array.from(triangles),
  });
  return [half(halves[0]), half(halves[1])];
}
