import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

/** The camera facts one pick billboard is sized from in the vertex shader. */
export type MilkyWayPickFrame = {
  readonly viewProj: Float32Array;
  readonly viewportPx: Vec2;
  readonly camPosWorld: Readonly<Vec3>;
  readonly pxPerRad: number;
  /** The disk's pick code, stamped by the fragment. */
  readonly pickCode: number;
};
