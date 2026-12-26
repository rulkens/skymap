import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';
import { APPLY_LAYOUT } from '../layouts/applyLayout';

export function applyPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapDustCdfScanApplyPipe',
    layout: [APPLY_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csApplyRingOffsets' },
  };
}
