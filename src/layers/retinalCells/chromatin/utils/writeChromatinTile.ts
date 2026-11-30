import { mat4d } from 'wgpu-matrix';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { NucleusMask } from '../@types/NucleusMask';
import {
  CAMERA_NM_FLOATS,
  CLIP_FROM_TILE_FLOATS,
  EMPTY_NM_FLOATS,
  EYE_FROM_TILE_FLOATS,
  MASK_FROM_TILE_FLOATS,
} from '../data/chromatinUniforms.constants';

const UM_PER_NM = 1e-3;

/**
 * Writes one `ChromatinTile` at float `at`: the tile's nm (round its centre, in its cube turn) to
 * clip space, to the lit frame and to the mask's texture coordinates, and the camera in the tile's
 * nm. Every map is folded in f64 from the cell's own and rounded to f32 once, so an item's few
 * hundred nm reach the GPU with the tile's place already cancelled against the camera's: no f32
 * ever holds micrometres plus nanometres (chromatinPrecision.test.ts). `eyeFromCell` lights only.
 * `emptyUm` (the tile's corners, `ChromatinPlan.emptyUmOfSlot`) goes in nm.
 */
export function writeChromatinTile(
  out: Float32Array,
  at: number,
  clipFromCell: ArrayLike<number>,
  eyeFromCell: ArrayLike<number>,
  mask: NucleusMask,
  centreUm: Vec3,
  turn: readonly number[],
  cameraUm: Vec3,
  emptyUm: readonly number[],
): void {
  // Column-major: column j is the turn's column j in µm per nm, then the centre.
  // prettier-ignore
  const cellFromTile = Float64Array.from([
    turn[0]! * UM_PER_NM, turn[3]! * UM_PER_NM, turn[6]! * UM_PER_NM, 0,
    turn[1]! * UM_PER_NM, turn[4]! * UM_PER_NM, turn[7]! * UM_PER_NM, 0,
    turn[2]! * UM_PER_NM, turn[5]! * UM_PER_NM, turn[8]! * UM_PER_NM, 0,
    centreUm[0], centreUm[1], centreUm[2], 1,
  ]);
  const size = mask.dims.map((n) => n * mask.voxelUm);
  // prettier-ignore
  const maskFromCell = Float64Array.from([
    1 / size[0]!, 0, 0, 0,
    0, 1 / size[1]!, 0, 0,
    0, 0, 1 / size[2]!, 0,
    -mask.originUm[0] / size[0]!, -mask.originUm[1] / size[1]!, -mask.originUm[2] / size[2]!, 1,
  ]);
  out.set(
    mat4d.multiply(Float64Array.from(clipFromCell), cellFromTile),
    at + CLIP_FROM_TILE_FLOATS,
  );
  out.set(mat4d.multiply(Float64Array.from(eyeFromCell), cellFromTile), at + EYE_FROM_TILE_FLOATS);
  out.set(mat4d.multiply(maskFromCell, cellFromTile), at + MASK_FROM_TILE_FLOATS);
  // The turn's transpose takes the cell back into the tile.
  const d = [0, 1, 2].map((a) => (cameraUm[a]! - centreUm[a]!) / UM_PER_NM);
  for (let row = 0; row < 3; row++) {
    out[at + CAMERA_NM_FLOATS + row] =
      turn[row]! * d[0]! + turn[3 + row]! * d[1]! + turn[6 + row]! * d[2]!;
  }
  emptyUm.forEach((um, corner) => (out[at + EMPTY_NM_FLOATS + corner] = um / UM_PER_NM));
}
