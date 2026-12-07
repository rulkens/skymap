/**
 * packDustExtinctionUniforms — the CPU half of `dustExtinction/io.wesl`'s `DustExtinctionUniforms`
 * (176 B), pinned field by field by packDustExtinctionUniforms.test.ts.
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
  out[36] = Math.log1p(inputs.nativePeak);
  out[37] = inputs.baseVoxelMpc;
  out[38] = inputs.steps;
  out[39] = inputs.densityScale;
  out[40] = inputs.supportRadiusMpc;
}
