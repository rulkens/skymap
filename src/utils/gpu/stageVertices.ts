import type { VertexLayout } from '../../../packages/shared/src/@types/rendering/pipelines/VertexLayout';

// One staging per layout: `queue.writeBuffer` copies at the call, so callers share it safely.
const stagingByLayout = new WeakMap<object, Float32Array>();

/**
 * The shared staging for `layout`, holding at least `count` records (`layout.arrayStride` bytes
 * each). A caller that fills records itself writes field `f` of record `i` at word
 * `i * (arrayStride >> 2) + (layout.record.fields[f].offset >> 2)`, then `uploadVertices`.
 * Allocates only when `count` outgrows it; old contents are not cleared.
 */
export function stageVertices(layout: VertexLayout, count: number): Float32Array {
  const words = (count * layout.arrayStride) >> 2;
  let staging = stagingByLayout.get(layout);
  if (staging === undefined || staging.length < words) {
    staging = new Float32Array(words);
    stagingByLayout.set(layout, staging);
  }
  return staging;
}
