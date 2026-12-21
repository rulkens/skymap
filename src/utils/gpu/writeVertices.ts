import type { VertexLayout } from '../../../packages/shared/src/@types/rendering/pipelines/VertexLayout';
import { writeInstances } from './writeInstances';

// One staging per layout: `queue.writeBuffer` copies at the call, so callers share it safely.
const stagingByLayout = new WeakMap<object, Float32Array>();

/**
 * Packs `count` records into `buffer` from one column per input of `layout` (`components` numbers
 * per record, as `writeInstances` takes them), record `i` landing at `(firstVertex + i) * stride`.
 * The buffer must already hold that many records. Allocates only when `count` outgrows the staging.
 */
export function writeVertices<Fields extends string>(
  device: GPUDevice,
  buffer: GPUBuffer,
  layout: VertexLayout<Fields>,
  columns: { readonly [K in Fields]: ArrayLike<number> },
  count: number,
  firstVertex = 0,
): void {
  const words = (count * layout.layout.arrayStride) >> 2;
  let staging = stagingByLayout.get(layout);
  if (staging === undefined || staging.length < words) {
    staging = new Float32Array(words);
    stagingByLayout.set(layout, staging);
  }
  // The columns' type is `Fields`-generic here; `VertexLayout` ties them to the record's fields.
  writeInstances(layout.record, staging, columns as never, count);
  device.queue.writeBuffer(
    buffer,
    firstVertex * layout.layout.arrayStride,
    staging as GPUAllowSharedBufferSource,
    0,
    words,
  );
}
