import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { WorkbenchPadPlan } from '../../@types/volumes/WorkbenchPadPlan';

/** buildVolumePyramid's `checkCropRule`: x and y in whole 96s, z in whole 8s. */
const AXIS_MULTIPLE: Vec3 = [96, 96, 8];

/** Pads each axis up to its crop-rule multiple, centred (low side = floor(pad / 2)). */
export function planWorkbenchPad(dims: Vec3, originMpc: Vec3, voxelMpc: number): WorkbenchPadPlan {
  const paddedDims = dims.map(
    (d, i) => Math.ceil(d / AXIS_MULTIPLE[i]!) * AXIS_MULTIPLE[i]!,
  ) as Vec3;
  const lowPad = paddedDims.map((p, i) => Math.floor((p - dims[i]!) / 2)) as Vec3;
  return {
    paddedDims,
    lowPad,
    originMpc: originMpc.map((o, i) => o - lowPad[i]! * voxelMpc) as Vec3,
  };
}
