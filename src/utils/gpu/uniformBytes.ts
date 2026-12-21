import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import { writeUniforms } from './writeUniforms';

/** `values` packed into a fresh `layout.size` array: the `initial` of a `uniformBuffer` whose contents never change. */
export function uniformBytes<V>(layout: StructLayout<V>, values: V): Float32Array {
  const bytes = new Float32Array(layout.size >> 2);
  writeUniforms(layout, bytes, values);
  return bytes;
}
