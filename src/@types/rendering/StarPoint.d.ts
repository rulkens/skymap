import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** One point source as `bodies/starPoints/vertex.wesl` reads it: a seeded star, or a body's dot. */
export type StarPoint = {
  /** Camera-relative, Mpc. */
  readonly positionMpc: Readonly<Vec3>;
  readonly color: Readonly<Vec3>;
  readonly absMag: number;
};
