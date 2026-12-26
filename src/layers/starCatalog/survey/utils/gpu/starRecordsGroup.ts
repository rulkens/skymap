import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { STAR_RECORDS_LAYOUT } from '../../render/layouts/starRecordsLayout';
import type { StarSourceGpu } from '../../@types/StarSourceGpu';

/** `@group(2)` of the survey draws: the source's records (cached per buffer). */
export function starRecordsGroup(device: GPUDevice, { records }: StarSourceGpu): GPUBindGroup {
  return bindGroup(device, STAR_RECORDS_LAYOUT, { records });
}
