import type { ProceduralDiskFrame } from '../@types/ProceduralDiskFrame';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { PROCEDURAL_DISK_UNIFORM_LAYOUT } from '../data/proceduralDiskUniformLayout.constants';

/** Packs the camera `Uniforms` image and uploads it to `buffer`. */
export function writeProceduralDiskUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  frame: ProceduralDiskFrame,
): void {
  writeUniformBuffer(device, buffer, PROCEDURAL_DISK_UNIFORM_LAYOUT, {
    cam: { viewProj: frame.viewProj, viewportPx: frame.viewportPx, pxPerRad: frame.pxPerRad },
    camPosWorld: frame.camPosWorld,
    pxPerRad: frame.pxPerRad,
  });
}
