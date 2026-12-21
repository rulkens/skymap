import type { DetailRegionDraw } from '../../../../../@types/rendering/DetailRegionDraw';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { VOLUME_REGION_NO_FADE } from '../data/volumeRegionNoFade.constants';
import { VOLUME_REGION_UNIFORMS } from '../render/uniforms/volumeRegionUniforms';

/** Writes one detail region's box and fade frames into a region uniform block; shared by every march that binds one. */
export function writeVolumeRegionUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  region: DetailRegionDraw,
): void {
  const { fade } = region;
  writeUniformBuffer(device, buffer, VOLUME_REGION_UNIFORMS, {
    settledLo: region.settledLo,
    voxelMpc: region.voxelMpc,
    settledHi: region.settledHi,
    fadeW: fade ? fade.w : 0,
    texScale: region.texScale,
    intoLo: fade ? fade.intoLo : VOLUME_REGION_NO_FADE,
    intoHi: fade ? fade.intoHi : VOLUME_REGION_NO_FADE,
    outLo: fade ? fade.outLo : VOLUME_REGION_NO_FADE,
    outHi: fade ? fade.outHi : VOLUME_REGION_NO_FADE,
  });
}
