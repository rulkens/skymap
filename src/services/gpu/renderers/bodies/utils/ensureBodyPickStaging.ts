import type { BodyPickStaging } from '../@types/BodyPickStaging';

/** Make `staging` hold at least `bytes`, doubling; the old contents are not carried over. */
export function ensureBodyPickStaging(staging: BodyPickStaging, bytes: number): void {
  if (bytes <= staging.bytes.byteLength) return;
  let size = staging.bytes.byteLength;
  while (size < bytes) size *= 2;
  staging.bytes = new ArrayBuffer(size);
  staging.f32 = new Float32Array(staging.bytes);
  staging.u32 = new Uint32Array(staging.bytes);
}
