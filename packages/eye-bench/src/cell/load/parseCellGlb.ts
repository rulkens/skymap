import { readGlbAccessor } from '../../../../../src/layers/eye/globe/utils/readGlbAccessor';
import { readGlbChunks } from '../../../../../src/layers/eye/globe/utils/mesh/readGlbChunks';
import type { CellGeometry } from '../../../@types/cell/CellGeometry';
import { CELL_PARTS } from '../data/cellParts.constant';

/** bakeGanglionCell.py's GLB as the cell's parts: one untransformed node per part, float32
 * POSITION and NORMAL, uint32 indices, the format the eye's own GLB is read in. */
export function parseCellGlb(bytes: ArrayBuffer): CellGeometry {
  const { doc, bin } = readGlbChunks(bytes, 'parseCellGlb');
  const geometry: CellGeometry = {};
  for (const part of CELL_PARTS) {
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
