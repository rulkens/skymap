import type { VertexLayout } from '../../../packages/shared/src/@types/rendering/pipelines/VertexLayout';
import { stageVertices } from './stageVertices';
import { uploadVertices } from './uploadVertices';
import { writeInstances } from './writeInstances';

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
  const staging = stageVertices(layout, count);
  // The columns' type is `Fields`-generic here; `VertexLayout` ties them to the record's fields.
  writeInstances(layout.record, staging, columns as never, count);
  uploadVertices(device, buffer, layout, staging, count, firstVertex);
}
