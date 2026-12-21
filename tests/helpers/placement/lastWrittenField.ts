import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { FakeGpuCalls } from '../gpu/fakeGpuDevice';

/** A scalar or vector field of the last `writeBuffer` to `buffer`, read back through the struct's own layout. */
export function lastWrittenField(
  calls: FakeGpuCalls,
  buffer: GPUBuffer,
  layout: StructLayout,
  field: string,
): number | number[] {
  const write = calls.writeBuffer.filter((w) => w.buffer === buffer).at(-1);
  const bytes =
    write?.bytes ?? (write?.data instanceof ArrayBuffer ? new Uint8Array(write.data) : undefined);
  if (bytes === undefined) throw new Error(`nothing written to the buffer for ${field}`);
  const f = layout.fields[field];
  if (f === undefined || (f.kind !== 'scalar' && f.kind !== 'vec')) {
    throw new Error(`${field} is not a scalar or vector field`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const read = (at: number) =>
    f.scalar === 'f32'
      ? view.getFloat32(at, true)
      : f.scalar === 'u32'
        ? view.getUint32(at, true)
        : view.getInt32(at, true);
  if (f.kind === 'scalar') return read(f.offset);
  return Array.from({ length: f.lanes }, (_, i) => read(f.offset + 4 * i));
}
