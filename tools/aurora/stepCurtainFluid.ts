/**
 * stepCurtainFluid — one step of a Stam-type stable-fluids solver (Stam 1999) on the strip:
 * semi-Lagrangian advection of both velocity components and of the electron flux, each traced
 * back from its own sample point, then the pressure projection. No viscosity term: the
 * advection's own interpolation already diffuses.
 */

import type { CurtainFluid } from './@types/CurtainFluid';
import { projectCurtainFluid } from './projectCurtainFluid';
import { sampleCurtainField } from './sampleCurtainField';

export function stepCurtainFluid(fluid: CurtainFluid): void {
  const { width, height, along, across, flux } = fluid;
  const alongAt = (x: number, y: number): number => sampleCurtainField(along, width, 0, 0.5, x, y);
  const acrossAt = (x: number, y: number): number =>
    sampleCurtainField(across, width, 0.5, 0, x, y);

  const nextAlong = new Float64Array(along.length);
  const nextAcross = new Float64Array(across.length);
  const nextFlux = new Float64Array(flux.length);
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const cell = row * width + col;
      nextAlong[cell] = alongAt(col - along[cell]!, row + 0.5 - acrossAt(col, row + 0.5));
      if (row > 0) {
        nextAcross[cell] = acrossAt(col + 0.5 - alongAt(col + 0.5, row), row - across[cell]!);
      }
      nextFlux[cell] = sampleCurtainField(
        flux,
        width,
        0.5,
        0.5,
        col + 0.5 - alongAt(col + 0.5, row + 0.5),
        row + 0.5 - acrossAt(col + 0.5, row + 0.5),
      );
    }
  }
  fluid.along = nextAlong;
  fluid.across = nextAcross;
  fluid.flux = nextFlux;
  projectCurtainFluid(fluid);
}
