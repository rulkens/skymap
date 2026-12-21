import type { ProceduralDiskFrame } from '../@types/ProceduralDiskFrame';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { PROCEDURAL_DISK_UNIFORM_LAYOUT } from '../data/proceduralDiskUniformLayout';

/** Fills `scratch` with the camera `Uniforms` image and uploads it to `buffer`. */
export function writeProceduralDiskUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  scratch: Float32Array,
  frame: ProceduralDiskFrame,
): void {
  writeUniforms(PROCEDURAL_DISK_UNIFORM_LAYOUT, scratch, {
    cam: { viewProj: frame.viewProj, viewportPx: frame.viewportPx, pxPerRad: frame.pxPerRad },
    camPosWorld: frame.camPosWorld,
    pxPerRad: frame.pxPerRad,
  });
  device.queue.writeBuffer(buffer, 0, scratch as GPUAllowSharedBufferSource);
}
