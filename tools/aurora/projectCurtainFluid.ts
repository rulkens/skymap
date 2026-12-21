/**
 * projectCurtainFluid — removes the divergence from the strip's velocity, exactly: the pressure
 * Poisson equation is solved by a Fourier transform along the periodic axis and one tridiagonal
 * solve per wavenumber across it. On the staggered grid the face differences of that pressure are
 * the discrete Laplacian's own gradient, so the result is divergence-free to rounding. The paper
 * uses multigrid (it runs on the GPU); a direct solve is shorter and this runs once, offline.
 */

import type { CurtainFluid } from './@types/CurtainFluid';
import { fftRadix2 } from './fftRadix2';

export function projectCurtainFluid(fluid: CurtainFluid): void {
  const { width, height, along, across } = fluid;
  const real = new Float64Array(width * height);
  const imaginary = new Float64Array(width * height);
  for (let row = 0; row < height; row += 1) {
    const rowReal = real.subarray(row * width, (row + 1) * width);
    for (let col = 0; col < width; col += 1) {
      const cell = row * width + col;
      rowReal[col] =
        along[row * width + ((col + 1) % width)]! -
        along[cell]! +
        across[cell + width]! -
        across[cell]!;
    }
    fftRadix2(rowReal, imaginary.subarray(row * width, (row + 1) * width), false);
  }

  // Thomas algorithm down each wavenumber's column; off-diagonals are 1.
  const upper = new Float64Array(height);
  for (let wave = 0; wave < width; wave += 1) {
    const alongTerm = 2 * Math.cos((2 * Math.PI * wave) / width) - 2;
    for (const part of [real, imaginary]) {
      for (let row = 0; row < height; row += 1) {
        const neighbours = (row > 0 ? 1 : 0) + (row < height - 1 ? 1 : 0);
        // Wavenumber 0 is singular (pressure is defined up to a constant): pin its first row.
        let diagonal = alongTerm - neighbours - (wave === 0 && row === 0 ? 1 : 0);
        let value = part[row * width + wave]!;
        if (row > 0) {
          diagonal -= upper[row - 1]!;
          value -= part[(row - 1) * width + wave]!;
        }
        upper[row] = 1 / diagonal;
        part[row * width + wave] = value / diagonal;
      }
      for (let row = height - 2; row >= 0; row -= 1) {
        part[row * width + wave] =
          part[row * width + wave]! - upper[row]! * part[(row + 1) * width + wave]!;
      }
    }
  }

  for (let row = 0; row < height; row += 1) {
    fftRadix2(
      real.subarray(row * width, (row + 1) * width),
      imaginary.subarray(row * width, (row + 1) * width),
      true,
    );
  }
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const cell = row * width + col;
      along[cell] = along[cell]! - (real[cell]! - real[row * width + ((col + width - 1) % width)]!);
      if (row > 0) across[cell] = across[cell]! - (real[cell]! - real[cell - width]!);
    }
  }
}
