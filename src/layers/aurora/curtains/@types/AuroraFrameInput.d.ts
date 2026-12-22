import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { BodyState } from '../../../../@types/scene/BodyState';
import type { AuroraFrame } from './AuroraFrame';

/** What `auroraFrameOf` composes one draw's `AuroraFrame` from. */
export type AuroraFrameInput = Pick<AuroraFrame, 'opacity' | 'depth' | 'debugView' | 'sheet'> & {
  /** The slab's f64 proj·view and the eye, both in world Mpc. */
  readonly vp: Float64Array;
  readonly eyeMpc: Readonly<Vec3>;
  readonly earth: BodyState;
  /** The scene clock, never the wall clock: `curtainLoopAt` says why. */
  readonly simSeconds: number;
};
