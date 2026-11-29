import type { EyeMeshPart } from '../../../../@types/eye/EyeMeshPart';

/** Several meshes as one, each part's indices shifted past the vertices before it. */
export function mergeMeshParts(parts: readonly EyeMeshPart[]): EyeMeshPart {
  const vertexFloats = parts.reduce((sum, part) => sum + part.positions.length, 0);
  const positions = new Float32Array(vertexFloats);
  const normals = new Float32Array(vertexFloats);
  const indices = new Uint32Array(parts.reduce((sum, part) => sum + part.indices.length, 0));
  let floatAt = 0;
  let indexAt = 0;
  for (const part of parts) {
    positions.set(part.positions, floatAt);
    normals.set(part.normals, floatAt);
    const firstVertex = floatAt / 3;
    for (let i = 0; i < part.indices.length; i++)
      indices[indexAt + i] = part.indices[i]! + firstVertex;
    floatAt += part.positions.length;
    indexAt += part.indices.length;
  }
  return { positions, normals, indices };
}
