/**
 * packDustExtinctionUniforms — the CPU half of `dustExtinction/io.wesl`'s `DustExtinctionUniforms`
 * (176 B), pinned field by field by packDustExtinctionUniforms.test.ts. Mips past the pyramid's
 * last level keep a zero peak: the texture has none, so the shader never reads them.
 */

import type { DustExtinctionUniformInputs } from '../@types/DustExtinctionUniformInputs';

export const DUST_EXTINCTION_UNIFORM_BYTES = 176;

export function packDustExtinctionUniforms(
  out: Float32Array,
  inputs: DustExtinctionUniformInputs,
): void {
  out.fill(0);
  out.set(inputs.invViewProj, 0);
  out.set(inputs.invModelMatrix, 16);
  out.set(inputs.cameraPosWorld, 32);
  out[35] = inputs.pxPerRad;
  for (let mip = 0; mip < 3; mip++) {
    const peak = inputs.levelMax[inputs.baseLevel + mip];
    if (peak !== undefined) out[36 + mip] = Math.log1p(peak);
  }
  out[40] = Math.log1p(inputs.levelMax[0]);
  out[41] = inputs.baseVoxelMpc;
  out[42] = inputs.steps;
  out[43] = inputs.densityScale;
}
