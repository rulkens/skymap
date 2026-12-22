import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { scatteringParamsValues } from '../../../../utils/atmosphere/scatteringParamsValues';
import { EARTH_AIR } from '../data/earthAir.constants';
import { EARTH_SCATTERING_UNIFORMS } from '../render/uniforms/earthScatteringUniforms';

/** Earth's `ScatteringParams` block, as the body Layer's own bake reads it. */
export function earthScatteringParams(): Float32Array<ArrayBuffer> {
  const block = new Float32Array(EARTH_SCATTERING_UNIFORMS.size >> 2);
  writeUniforms(EARTH_SCATTERING_UNIFORMS, block, scatteringParamsValues(EARTH_AIR));
  return block;
}
