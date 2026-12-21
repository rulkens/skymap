/** The dust CDF scan's three kernels as data: one module, one entry point each. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

import ismMapDustCdfScanWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';

const DUST_CDF_SCAN: ShaderSource = {
  label: 'galaxy:ismMapDustCdfScan',
  code: ismMapDustCdfScanWgsl,
};

export const RING_SCAN_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustCdfScanRingScanPipe',
  layout: 'auto',
  compute: { module: DUST_CDF_SCAN, entryPoint: 'csRingScan' },
};
export const FOLD_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustCdfScanFoldPipe',
  layout: 'auto',
  compute: { module: DUST_CDF_SCAN, entryPoint: 'csFoldRingOffsets' },
};
export const APPLY_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustCdfScanApplyPipe',
  layout: 'auto',
  compute: { module: DUST_CDF_SCAN, entryPoint: 'csApplyRingOffsets' },
};
