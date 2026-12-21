import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import { writeUniforms } from './writeUniforms';

// One scratch per layout object: `queue.writeBuffer` copies at the call, so callers share it safely.
const scratchByLayout = new WeakMap<object, Float32Array>();

/**
 * The one way to fill a `uniformBuffer` resource: `writeUniforms` into a staging array this helper
 * owns (one per `layout`, so a Def declares no scratch for it), then `queue.writeBuffer` to `buffer`
 * at `bufferOffset` (`slot * UNIFORM_SLOT_STRIDE` for a slotted buffer). No per-call allocation;
 * padding stays zero because it is never written.
 */
export function writeUniformBuffer<V>(
  device: GPUDevice,
  buffer: GPUBuffer,
  layout: StructLayout<V>,
  values: V,
  bufferOffset = 0,
): void {
  let scratch = scratchByLayout.get(layout);
  if (scratch === undefined) {
    scratch = new Float32Array(layout.size >> 2);
    scratchByLayout.set(layout, scratch);
  }
  writeUniforms(layout, scratch, values);
  device.queue.writeBuffer(buffer, bufferOffset, scratch as GPUAllowSharedBufferSource);
}
