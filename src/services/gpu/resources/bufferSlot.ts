import type { BufferSlotSpec } from '../../../@types/rendering/resources/BufferSlotSpec';

/**
 * A buffer whose size arrives with its data (an asset, a growing instance set); materialises to
 * `{ current: GPUBuffer | null }`. Pick it over `storageBuffer`/`vertexBuffer`, whose size is fixed
 * at creation. Only `ensureBufferBytes` (grow), `setBufferData` (replace) and `clearBuffer` change
 * `current`; `usage` omits COPY_DST, which they add.
 */
export function bufferSlot(
  label: string,
  usage: GPUBufferUsageFlags,
  initialBytes?: number,
): BufferSlotSpec {
  return initialBytes === undefined
    ? { kind: 'bufferSlot', label, usage }
    : { kind: 'bufferSlot', label, usage, initialBytes };
}
