import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import { writeUniforms } from './writeUniforms';

// One scratch per layout object: `queue.writeBuffer` copies at the call, so callers share it safely.
const scratchByLayout = new WeakMap<object, Float32Array>();

/** Writes `values` into a uniform buffer; for a slotted buffer, `bufferOffset` is `slot * UNIFORM_SLOT_STRIDE`. */
export function writeUniformBuffer<V>(
  device: GPUDevice,
  buffer: GPUBuffer,
  layout: StructLayout<V>,
  values: V,
  bufferOffset = 0,
): void {
  let scratch = scratchByLayout.get(layout);
  if (scratch === undefined) {
    // Zeroed once and padding is never written, so padding stays zero.
    scratch = new Float32Array(layout.size >> 2);
    scratchByLayout.set(layout, scratch);
  }
  writeUniforms(layout, scratch, values);
  device.queue.writeBuffer(buffer, bufferOffset, scratch as GPUAllowSharedBufferSource);
}
