import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/** One ring to draw. `ringRadiusPx` is final (the halo factor is baked in); `alpha` 1 is opaque. */
export type SelectionRingHalo = {
  readonly worldPos: Readonly<Vec3>;
  readonly ringRadiusPx: number;
  readonly alpha: number;
};
