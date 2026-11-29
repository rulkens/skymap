import { valueNoise3Channels } from '../../utils/math/valueNoise3Channels';
import { DRIFT_CELL_UM, TONE_BYTES_PER_VERTEX, TONE_SNORM_MAX } from '../data/cellTone.constants';

/** A slow tone drift over the µm point into `out`'s first three channels (`cellVertexTone`), for a
 * one-piece cell: value noise on a DRIFT_CELL_UM lattice, continuous across the cell's parts. */
export function writeDriftTone(out: Int8Array, positions: Float32Array): void {
  const noise = new Float64Array(3);
  for (let v = 0; v < positions.length / 3; v++) {
    valueNoise3Channels(
      positions[v * 3]! / DRIFT_CELL_UM,
      positions[v * 3 + 1]! / DRIFT_CELL_UM,
      positions[v * 3 + 2]! / DRIFT_CELL_UM,
      noise,
    );
    for (let channel = 0; channel < 3; channel++) {
      out[v * TONE_BYTES_PER_VERTEX + channel] = Math.round(
        (2 * noise[channel]! - 1) * TONE_SNORM_MAX,
      );
    }
  }
}
