import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';
import { RING_SCAN_LAYOUT } from '../layouts/ringScanLayout';

export function ringScanPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapDustCdfScanRingScanPipe',
    layout: [RING_SCAN_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csRingScan' },
  };
}
