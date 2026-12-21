import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';
import { FOLD_LAYOUT } from '../layouts/foldLayout';

export function foldPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapDustCdfScanFoldPipe',
    layout: [FOLD_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csFoldRingOffsets' },
  };
}
