import type { NpyHeader } from '../../@types/parsers/NpyHeader';
import { readNpySlab } from './readNpySlab';

/** Over a whole f32 `.npy`, read in slabs of about 128 MiB: the raw max, the count of positive
 *  values, and how many lie above `top`. */
export function npyPeakAndTail(
  fd: number,
  header: NpyHeader,
  top: number,
): { peak: number; positive: number; above: number } {
  const [nx, ...rest] = header.shape;
  const rowBytes = rest.reduce((a, b) => a * b, 4);
  const rowsPerRead = Math.max(1, Math.floor(2 ** 27 / rowBytes));
  let peak = -Infinity;
  let positive = 0;
  let above = 0;
  for (let x0 = 0; x0 < nx!; x0 += rowsPerRead) {
    for (const v of readNpySlab(fd, header, x0, Math.min(rowsPerRead, nx! - x0))) {
      if (v > peak) peak = v;
      if (v > 0) positive++;
      if (v > top) above++;
    }
  }
  return { peak, positive, above };
}
