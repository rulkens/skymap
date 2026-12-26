import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** Writes the law's kRgb into an `extinctionKRgb` uniform (a bare `vec3f` binding, 16 bytes rounded up). Every draw writes it: three floats cost less than remembering the last. */
export function writeExtinctionKRgb(device: GPUDevice, buffer: GPUBuffer, kRgb: Vec3): void {
  device.queue.writeBuffer(buffer, 0, new Float32Array(kRgb));
}
