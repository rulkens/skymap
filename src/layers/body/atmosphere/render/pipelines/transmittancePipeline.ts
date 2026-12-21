import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import TRANSMITTANCE from '../../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';
import { TRANSMITTANCE_LAYOUT } from '../layouts/transmittanceLayout';

export function transmittancePipeline(): ComputePipelineSpec {
  return {
    label: 'atmosphere-transmittance-pipeline',
    layout: [TRANSMITTANCE_LAYOUT],
    compute: { module: TRANSMITTANCE, entryPoint: 'cs' },
  };
}
