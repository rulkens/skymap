import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { SampledDepthBinding } from '../../../../@types/rendering/SampledDepthBinding';
import type { AuroraDebugView } from '../../@types/AuroraDebugView';
import type { BandMotion } from '../../band/@types/BandMotion';
import type { CurtainLoop } from './CurtainLoop';
import type { SheetLight } from './SheetLight';

/** One aurora draw's inputs. The geometry is in Earth's body-fixed axes: the view ray is
 *  `rayBase + u * rayAcrossU + v * rayAcrossV` over screen uv, the eye is in km from Earth's centre. */
export type AuroraFrame = {
  readonly rayBase: Vec3;
  readonly rayAcrossU: Vec3;
  readonly rayAcrossV: Vec3;
  readonly camPosKm: Vec3;
  readonly opacity: number;
  readonly depth: SampledDepthBinding;
  readonly loop: CurtainLoop;
  readonly band: BandMotion;
  readonly debugView: AuroraDebugView;
  readonly sheet: SheetLight;
  /** Core's blue-noise mask (`state.gpu.jitterMask`); not owned. */
  readonly jitterMask: GPUTexture;
};
