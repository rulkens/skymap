/**
 * regionUniforms — the TS twin of `shaders/lib/volumeSample.wesl`'s `RegionUniforms`: one field's
 * detail region (`DetailRegionDraw`) as every volume march reads it. Both marches pack through
 * here, so the hand-literal offsets live once; volumeUniformsLayout.parity.test.ts pins them.
 */

import type { DetailRegionDraw } from '../../../@types/rendering/DetailRegionDraw';

export const REGION_UNIFORM_BYTES = 112;

// settledLo 0, voxelMpc 12, settledHi 16, fadeW 28, texScale 32, intoLo 48, intoHi 64, outLo 80,
// outHi 96; the fade members stay 0 while steady. `out` is reused, hence the zero-fill.
export function writeRegionUniforms(out: Float32Array, region: DetailRegionDraw): void {
  out.fill(0);
  out.set(region.settledLo, 0);
  out[3] = region.voxelMpc;
  out.set(region.settledHi, 4);
  out.set(region.texScale, 8);
  if (region.fade) {
    out[7] = region.fade.w;
    out.set(region.fade.intoLo, 12);
    out.set(region.fade.intoHi, 16);
    out.set(region.fade.outLo, 20);
    out.set(region.fade.outHi, 24);
  }
}
