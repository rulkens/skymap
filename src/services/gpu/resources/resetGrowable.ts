import type { GrowableBuffer } from '../../../@types/rendering/resources/GrowableBuffer';
import { createBufferResource } from './createBufferResource';

/** Frees a grown buffer and starts over at its declared size: a feature going off gives its high-water memory back. */
export function resetGrowable(device: GPUDevice, growable: GrowableBuffer): void {
  growable.buffer.destroy();
  growable.buffer = createBufferResource(device, {
    kind: 'storageBuffer',
    label: growable.spec.label,
    bytes: growable.spec.bytes,
    extraUsage: growable.spec.extraUsage,
  });
}
