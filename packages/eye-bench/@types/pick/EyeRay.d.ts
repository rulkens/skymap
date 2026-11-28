import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** A ray from the camera through a canvas pixel, eye-frame mm; `dir` is unit length. */
export type EyeRay = {
  readonly origin: Readonly<Vec3>;
  readonly dir: Readonly<Vec3>;
};
