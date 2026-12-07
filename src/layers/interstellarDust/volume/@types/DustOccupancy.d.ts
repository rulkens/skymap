import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** `bakeDustOccupancy`'s codes over the level-0 brick grid, which spans the stored box. */
export type DustOccupancy = {
  readonly grid: Vec3;
  readonly codes: Uint8Array<ArrayBuffer>;
};
