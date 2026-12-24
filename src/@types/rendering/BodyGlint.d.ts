import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** One black-hole marker glint, fields named as `bodyGlint/vertex.wesl` reads them. */
export type BodyGlint = {
  /** Camera-relative anchor (Mpc), rebased in f64 before it narrows. */
  readonly position: Readonly<Vec3>;
  readonly color: Readonly<Vec3>;
  readonly brightness: number;
};
