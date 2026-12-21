import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

/** The CPU array a scratch spec sizes: a `Float32Array` for `{ floats }`, a `Uint32Array` for `{ u32s }`, a `Float64Array` for `{ f64s }`, an `ArrayBuffer` for `{ bytes }`. */
export function createScratch(
  spec: ScratchSpec,
): Float32Array | Uint32Array | Float64Array | ArrayBuffer {
  if ('floats' in spec.size) return new Float32Array(spec.size.floats);
  if ('u32s' in spec.size) return new Uint32Array(spec.size.u32s);
  if ('f64s' in spec.size) return new Float64Array(spec.size.f64s);
  return new ArrayBuffer(spec.size.bytes);
}
