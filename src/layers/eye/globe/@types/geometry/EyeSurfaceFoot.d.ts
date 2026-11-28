import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/** The point of a mesh surface nearest some point, and the surface's normal there. */
export type EyeSurfaceFoot = {
  /** mm, eye frame. */
  readonly position: Vec3;
  /** Unit; the mesh's vertex normals interpolated as its own draw interpolates them. */
  readonly normal: Vec3;
};
