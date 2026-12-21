/** The dust CDF scan's three kernels as data: one module, one entry point each. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

import ismMapDustCdfScanWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';

const DUST_CDF_SCAN: ShaderSource = {
  label: 'galaxy:ismMapDustCdfScan',
  code: ismMapDustCdfScanWgsl,
};

const CS = GPUShaderStage.COMPUTE;

/** Only the ring-scan kernel reads the map and the envelope; fold and apply use subsets of the shared binding numbers. */
export const RING_SCAN_LAYOUT = bindGroupLayoutSpec('ism-map-dust-cdf-ring-scan-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(2, CS, 'read-only-storage'),
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'storage'),
  bufferEntry(5, CS, 'read-only-storage'),
]);
export const FOLD_LAYOUT = bindGroupLayoutSpec('ism-map-dust-cdf-fold-bgl', [
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(4, CS, 'storage'),
]);
export const APPLY_LAYOUT = bindGroupLayoutSpec('ism-map-dust-cdf-apply-bgl', [
  bufferEntry(1, CS, 'uniform'),
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'storage'),
]);

export const RING_SCAN_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustCdfScanRingScanPipe',
  layout: [RING_SCAN_LAYOUT],
  compute: { module: DUST_CDF_SCAN, entryPoint: 'csRingScan' },
};
export const FOLD_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustCdfScanFoldPipe',
  layout: [FOLD_LAYOUT],
  compute: { module: DUST_CDF_SCAN, entryPoint: 'csFoldRingOffsets' },
};
export const APPLY_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustCdfScanApplyPipe',
  layout: [APPLY_LAYOUT],
  compute: { module: DUST_CDF_SCAN, entryPoint: 'csApplyRingOffsets' },
};
