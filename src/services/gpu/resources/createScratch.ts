import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

export function createScratch(spec: ScratchSpec): Float32Array | ArrayBuffer {
  return 'floats' in spec.size
    ? new Float32Array(spec.size.floats)
    : new ArrayBuffer(spec.size.bytes);
}
