import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { CROP_RULE_MULTIPLE } from '../data/cropRuleMultiple';
import type { WorkbenchPadPlan } from '../../@types/volumes/WorkbenchPadPlan';

/** Pads each axis up to its crop-rule multiple, centred (low side = floor(pad / 2)). */
export function planWorkbenchPad(dims: Vec3, originMpc: Vec3, voxelMpc: number): WorkbenchPadPlan {
  const paddedDims = dims.map(
    (d, i) => Math.ceil(d / CROP_RULE_MULTIPLE[i]!) * CROP_RULE_MULTIPLE[i]!,
  ) as Vec3;
  const lowPad = paddedDims.map((p, i) => Math.floor((p - dims[i]!) / 2)) as Vec3;
  return {
    paddedDims,
    lowPad,
    originMpc: originMpc.map((o, i) => o - lowPad[i]! * voxelMpc) as Vec3,
  };
}
