import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** One planet's per-instance record, in the body's local frame; `drawPlanet` pads each vec3 to the shader's `vec4`. */
export type PlanetInstance = {
  /** The column-major MVP, narrowed to f32 (16 numbers). */
  readonly mvp: ArrayLike<number>;
  /** Linear-RGB albedo. */
  readonly albedo: Readonly<Vec3>;
  readonly sunDir: Readonly<Vec3>;
  /** The analytic ray's origin, a pair with `mvp`. */
  readonly camPos: Readonly<Vec3>;
};
