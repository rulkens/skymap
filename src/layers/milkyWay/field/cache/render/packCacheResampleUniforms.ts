/**
 * packCacheResampleUniforms — `cacheResample/io.wesl`'s 80-byte
 * `CacheResampleUniforms`; that file's table is the offset authority.
 */
import type { FieldView } from '../../@types/FieldView';

export const CACHE_RESAMPLE_UNIFORM_FLOATS = 20;

export function packCacheResampleUniforms(
  camera: FieldView,
  gain: number,
  dst: Float32Array,
): Float32Array {
  dst.fill(0);
  dst.set(camera.right, 0);
  dst.set(camera.up, 4);
  dst.set(camera.fwd, 8);
  const { tanLeft, tanRight, tanDown, tanUp } = camera.frustum;
  dst.set([tanLeft, tanRight, tanDown, tanUp], 12);
  dst[16] = gain;
  return dst;
}
