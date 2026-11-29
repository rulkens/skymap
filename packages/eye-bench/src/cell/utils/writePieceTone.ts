import { integerHash3 } from '../../utils/math/integerHash3';
import { meshComponents } from '../../utils/mesh/meshComponents';
import {
  PIECE_TONE_GRID_UM,
  TONE_BYTES_PER_VERTEX,
  TONE_SNORM_MAX,
} from '../data/cellTone.constants';

/** One random tone per connected piece into `out`'s first three channels (`cellVertexTone`), each
 * uniform in ±TONE_SNORM_MAX from its own byte of a hash of the piece's centroid. */
export function writePieceTone(
  out: Int8Array,
  positions: Float32Array,
  indices: Uint32Array,
): void {
  const vertexCount = positions.length / 3;
  const { count, ofVertex } = meshComponents(indices, vertexCount);
  const sums = new Float64Array(count * 4);
  for (let v = 0; v < vertexCount; v++) {
    const at = ofVertex[v]! * 4;
    sums[at]! += positions[v * 3]!;
    sums[at + 1]! += positions[v * 3 + 1]!;
    sums[at + 2]! += positions[v * 3 + 2]!;
    sums[at + 3]! += 1;
  }
  const words = new Uint32Array(count);
  for (let piece = 0; piece < count; piece++) {
    const grid = sums[piece * 4 + 3]! * PIECE_TONE_GRID_UM;
    words[piece] = integerHash3(
      Math.round(sums[piece * 4]! / grid),
      Math.round(sums[piece * 4 + 1]! / grid),
      Math.round(sums[piece * 4 + 2]! / grid),
    );
  }
  const scale = TONE_SNORM_MAX / 127.5;
  for (let v = 0; v < vertexCount; v++) {
    const word = words[ofVertex[v]!]!;
    for (let channel = 0; channel < 3; channel++) {
      const byte = (word >>> (8 * channel)) & 255;
      out[v * TONE_BYTES_PER_VERTEX + channel] = Math.round((byte - 127.5) * scale);
    }
  }
}
