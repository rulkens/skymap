import type { GrowableBuffer } from '../../../@types/rendering/resources/GrowableBuffer';
import { ensureBufferBytes } from './ensureBufferBytes';

/**
 * Replaces the buffer's contents with `data`, growing it first when it no longer fits. The
 * buffer is rewritten whole, so a regrow's lost contents cost nothing. An empty write only
 * ensures the buffer exists, which is the common case for a galaxy with no dust or HII tier.
 */
export function writeGrowable(
  device: GPUDevice,
  growable: GrowableBuffer,
  data: Float32Array,
): GPUBuffer {
  const buffer = ensureBufferBytes(device, growable, data.byteLength);
  if (data.byteLength > 0) device.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
  return buffer;
}
