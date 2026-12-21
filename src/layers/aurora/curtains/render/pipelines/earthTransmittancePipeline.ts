import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import TRANSMITTANCE from '../../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';
import { EARTH_TRANSMITTANCE_LAYOUT } from '../layouts/earthTransmittanceLayout';

export const EARTH_TRANSMITTANCE_PIPELINE: ComputePipelineSpec = {
  label: 'aurora-transmittance-pipeline',
  layout: [EARTH_TRANSMITTANCE_LAYOUT],
  compute: { module: TRANSMITTANCE, entryPoint: 'cs' },
};
