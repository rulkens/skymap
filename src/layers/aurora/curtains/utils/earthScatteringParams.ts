import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { SCATTERING_PARAMS_LAYOUT } from '../../../body/atmosphere/data/atmosphereStructLayouts.constants';
import { scatteringParamsValues } from '../../../body/atmosphere/utils/scatteringParamsValues';
import { EARTH_AIR } from '../data/earthAir.constants';

/** Earth's `ScatteringParams` block, as the body Layer's own bake reads it. */
export function earthScatteringParams(): Float32Array<ArrayBuffer> {
  const block = new Float32Array(SCATTERING_PARAMS_LAYOUT.size >> 2);
  writeUniforms(SCATTERING_PARAMS_LAYOUT, block, scatteringParamsValues(EARTH_AIR));
  return block;
}
