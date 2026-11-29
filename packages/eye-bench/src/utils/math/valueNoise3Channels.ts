import { integerHash3 } from './integerHash3';

const BYTE = 1 / 255;
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Three independent trilinear value noises in [0, 1] into `out`, one hash per lattice corner with a
 * byte of it per channel (the shape of eye/tissue.wesl's valueNoise3, a third of the hashing). */
export function valueNoise3Channels(x: number, y: number, z: number, out: Float64Array): void {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const cz = Math.floor(z);
  const bx = smooth(x - cx);
  const by = smooth(y - cy);
  const bz = smooth(z - cz);
  let first = 0;
  let second = 0;
  let third = 0;
  for (let corner = 0; corner < 8; corner++) {
    const i = corner & 1;
    const j = (corner >> 1) & 1;
    const k = corner >> 2;
    const weight = (i ? bx : 1 - bx) * (j ? by : 1 - by) * (k ? bz : 1 - bz) * BYTE;
    const word = integerHash3(cx + i, cy + j, cz + k);
    first += weight * (word & 255);
    second += weight * ((word >>> 8) & 255);
    third += weight * ((word >>> 16) & 255);
  }
  out[0] = first;
  out[1] = second;
  out[2] = third;
}
