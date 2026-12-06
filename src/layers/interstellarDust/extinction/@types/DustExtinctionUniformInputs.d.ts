import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** `packDustExtinctionUniforms`' input. A named bag: every field is a bare number or array, so a
 *  positional transposition would type-check and render wrong. */
export type DustExtinctionUniformInputs = {
  /** The NEAR0 slab's inverse view-projection, narrowed from f64. */
  readonly invViewProj: ArrayLike<number>;
  readonly invModelMatrix: ArrayLike<number>;
  /** Origin-relative, as the NEAR0 slab frames it. */
  readonly cameraPosWorld: Readonly<Vec3>;
  /** The extinction row's own focal term (its height, not the canvas's). */
  readonly pxPerRad: number;
  readonly levelMax: readonly [number, number, number, number];
  /** The pyramid level the texture's mip 0 holds. */
  readonly baseLevel: number;
  readonly baseVoxelMpc: number;
  readonly steps: number;
  readonly densityScale: number;
};
