import type { Mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { VolumeFieldDrawInputs } from '../../../../../@types/rendering/VolumeFieldDrawInputs';
import type { VolumeFieldLiveness } from '../../../../../@types/rendering/VolumeFieldLiveness';

/** What `drawVolumeFields` reads per call: the view, the liveness the pass derived, and the march inputs. */
export type VolumeFieldDrawArgs<Id extends string> = VolumeFieldLiveness<Id> & {
  readonly viewProj: Mat4;
  readonly viewportPx: Vec2;
  readonly pxPerRad: number;
  readonly cameraPosWorld: Readonly<Vec3>;
  /** The engine's blue-noise mask (`EngineGpuHandles.jitterMask`): the ray starts' offsets. */
  readonly jitterMask: GPUTexture;
  /** Holds for every field of the call. */
  readonly inputs: VolumeFieldDrawInputs;
};
