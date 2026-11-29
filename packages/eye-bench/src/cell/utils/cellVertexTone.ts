import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { CellPart } from '../../../@types/cell/CellPart';
import { TONE_BYTES_PER_VERTEX } from '../data/cellTone.constants';
import { writeDriftTone } from './writeDriftTone';
import { writePieceTone } from './writePieceTone';
import { writeSynapseWeight } from './writeSynapseWeight';

/** A part's tone attribute, worked out at load from its mesh (no asset bytes): four snorm8 per
 * vertex, the tone.wesl jitter by piece or drift in the first three, the synapse patch's weight
 * from `synapses` (xyz µm) in the fourth; all zero where the part asks for neither. */
export function cellVertexTone(
  mesh: EyeMeshPart,
  part: Pick<CellPart, 'tone' | 'synapses'>,
  synapses: Float32Array,
): Int8Array {
  const out = new Int8Array((mesh.positions.length / 3) * TONE_BYTES_PER_VERTEX);
  if (part.tone === 'piece') writePieceTone(out, mesh.positions, mesh.indices);
  if (part.tone === 'drift') writeDriftTone(out, mesh.positions);
  if (part.synapses) writeSynapseWeight(out, mesh.positions, synapses);
  return out;
}
