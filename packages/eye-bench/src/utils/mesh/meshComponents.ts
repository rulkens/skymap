import type { MeshComponents } from '../../../@types/mesh/MeshComponents';

/** The root of `v` in the forest `parent`, halving the path on the way up. */
function rootOf(parent: Uint32Array, v: number): number {
  while (parent[v] !== v) {
    const up = parent[parent[v]!]!;
    parent[v] = up;
    v = up;
  }
  return v;
}

/** The connected pieces of an indexed triangle mesh, by union-find over its triangles' vertices;
 * pieces are numbered in order of their first vertex. */
export function meshComponents(indices: Uint32Array, vertexCount: number): MeshComponents {
  const parent = new Uint32Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) parent[v] = v;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    // Join under the smallest root, which keeps the trees shallow on meshes stored piece by piece.
    const a = rootOf(parent, indices[i]!);
    const b = rootOf(parent, indices[i + 1]!);
    const c = rootOf(parent, indices[i + 2]!);
    const low = Math.min(a, b, c);
    parent[a] = low;
    parent[b] = low;
    parent[c] = low;
  }
  // A root's piece number, by root vertex; a typed array, as a Map per vertex cost most of the time.
  const pieceOfRoot = new Int32Array(vertexCount).fill(-1);
  const ofVertex = new Uint32Array(vertexCount);
  let count = 0;
  for (let v = 0; v < vertexCount; v++) {
    const r = rootOf(parent, v);
    if (pieceOfRoot[r] === -1) pieceOfRoot[r] = count++;
    ofVertex[v] = pieceOfRoot[r]!;
  }
  return { count, ofVertex };
}
