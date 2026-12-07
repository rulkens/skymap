import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { brickId } from '../../../../utils/volume/brickId';

/**
 * One code per level-0 brick, x fastest: bit 0 when every code in it is 0, and on an empty brick
 * bit 1 + 2·axis + side (side 1 high) when a brick across that face, edge and corner neighbours
 * included, holds dust. Trilinear reads filter across a brick face, so the march skips an empty
 * brick only where no dusty neighbour reaches in (`dustExtinction/fragment.wesl`).
 */
export function bakeDustOccupancy(
  isEmpty: (brick: number) => boolean,
  grid: Readonly<Vec3>,
): Uint8Array<ArrayBuffer> {
  const codes = new Uint8Array(grid[0] * grid[1] * grid[2]);
  const dustAt = (c: Vec3) =>
    c.every((v, a) => v >= 0 && v < grid[a]!) && !isEmpty(brickId(c, grid));
  for (let z = 0; z < grid[2]; z++)
    for (let y = 0; y < grid[1]; y++)
      for (let x = 0; x < grid[0]; x++) {
        const at: Vec3 = [x, y, z];
        if (!isEmpty(brickId(at, grid))) continue;
        let code = 1;
        for (let axis = 0; axis < 3; axis++) {
          const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
          for (let side = 0; side < 2; side++) {
            let dust = false;
            for (let du = -1; du <= 1 && !dust; du++)
              for (let dv = -1; dv <= 1 && !dust; dv++) {
                const offset = [0, 0, 0];
                offset[axis] = side === 0 ? -1 : 1;
                offset[u] = du;
                offset[v] = dv;
                dust = dustAt(at.map((c, a) => c + offset[a]!) as Vec3);
              }
            if (dust) code |= 1 << (1 + 2 * axis + side);
          }
        }
        codes[brickId(at, grid)] = code;
      }
  return codes;
}
