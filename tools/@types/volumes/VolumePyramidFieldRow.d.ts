import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { ScalarFieldFrameKind } from '../../../packages/shared/src/@types/data/volume/ScalarFieldFrameKind';
import type { VolumeUnit } from '../../../packages/shared/src/@types/data/volume/VolumeUnit';
import type { RawDataKey } from '../../utils/io/rawDataRegistry';
import type { VolumeCodeCurve } from '../../../src/@types/data/volume/VolumeCodeCurve';

/** One density field `buildVolumePyramid.ts` builds; the geometry members become its sidecar. */
export type VolumePyramidFieldRow = {
  /** The source row's `binBaseName`, read from it (MCPM_ENTRY.binBaseName), never retyped. */
  readonly id: string;
  /** `<rawDataPath(dir)>/<stem>_d{2,4,8}.npy` for the pyramid, `_d1.npy` for the bricks; C-order (x slowest). */
  readonly npy: { readonly dir: RawDataKey; readonly stem: string };
  /** levelMax[0]: the d2 file cannot know the native peak. The brick build checks it. */
  readonly nativePeak: number;
  /** Code 255's raw value, the sidecar's `codeTop`: the `quantile` of the native grid's positive
   *  voxels (1 = the peak), so a few dense voxels need not starve the codes. The brick build checks
   *  that exactly the voxels past the quantile's rank lie above `value`. */
  readonly codeTop: { readonly value: number; readonly quantile: number };
  readonly gridDims: Vec3;
  /** The unit of `voxelSize` and `origin`, copied to the sidecar as written. */
  readonly unit: VolumeUnit;
  readonly voxelSize: number;
  readonly origin: Vec3;
  readonly frame: ScalarFieldFrameKind;
  readonly dataBox: { readonly originVox: Vec3; readonly dims: Vec3 };
  /** Copied to the sidecar, which is how a reader learns it. */
  readonly codeCurve: VolumeCodeCurve;
  readonly zeroBelowRaw: number;
};
