import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

/** The CPU array a scratch spec sizes: a `Float32Array` for `{ floats }`, a `Uint32Array` for `{ u32s }`, an `ArrayBuffer` for `{ bytes }`. */
export function createScratch(spec: ScratchSpec): Float32Array | Uint32Array | ArrayBuffer {
  if ('floats' in spec.size) return new Float32Array(spec.size.floats);
  if ('u32s' in spec.size) return new Uint32Array(spec.size.u32s);
  return new ArrayBuffer(spec.size.bytes);
}
