import type { MeshComponents } from '../../../@types/mesh/MeshComponents';

/** The connected pieces of an indexed triangle mesh, by union-find over its triangles' vertices. */
export function meshComponents(indices: Uint32Array, vertexCount: number): MeshComponents {
  const parent = new Uint32Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) parent[v] = v;
  const root = (v: number): number => {
    while (parent[v] !== v) {
      parent[v] = parent[parent[v]!]!;
      v = parent[v]!;
    }
    return v;
  };
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = root(indices[i]!);
    parent[root(indices[i + 1]!)] = a;
    parent[root(indices[i + 2]!)] = a;
  }
  const number = new Map<number, number>();
  const ofVertex = new Uint32Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) {
    const r = root(v);
    let piece = number.get(r);
    if (piece === undefined) {
      piece = number.size;
      number.set(r, piece);
    }
    ofVertex[v] = piece;
  }
  return { count: number.size, ofVertex };
}
