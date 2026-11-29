import { readGlbAccessor } from '../../../../../src/layers/eye/globe/utils/readGlbAccessor';
import { readGlbChunks } from '../../../../../src/layers/eye/globe/utils/mesh/readGlbChunks';
import type { CellGeometry } from '../../../@types/cell/CellGeometry';
import type { CellPart } from '../../../@types/cell/CellPart';

/** A bake script's GLB as the parts `parts` names: one untransformed node per part, float32
 * POSITION and NORMAL, uint32 indices, the format the eye's own GLB is read in. */
export function parseCellGlb(
  bytes: ArrayBuffer,
  parts: readonly Pick<CellPart, 'id' | 'node'>[],
): CellGeometry {
  const { doc, bin } = readGlbChunks(bytes, 'parseCellGlb');
  const geometry: Record<string, CellGeometry[string]> = {};
  for (const part of parts) {
    const mesh = doc.meshes[doc.nodes.find((node) => node.name === part.node)?.mesh ?? -1];
    const primitive = mesh?.primitives[0];
    if (primitive?.indices === undefined) continue;
    const { POSITION, NORMAL } = primitive.attributes;
    if (POSITION === undefined || NORMAL === undefined) {
      throw new Error(`parseCellGlb: '${part.node}' lacks a position or a normal`);
    }
    const positions = readGlbAccessor(doc, bin, POSITION);
    const normals = readGlbAccessor(doc, bin, NORMAL);
    if (!(positions instanceof Float32Array) || !(normals instanceof Float32Array)) {
      throw new Error(`parseCellGlb: '${part.node}' is not float32`);
    }
    geometry[part.id] = {
      positions,
      normals,
      indices: Uint32Array.from(readGlbAccessor(doc, bin, primitive.indices)),
    };
  }
  return geometry;
}
