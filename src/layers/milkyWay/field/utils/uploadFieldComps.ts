import type { BufferSlot } from '../../../../@types/rendering/resources/BufferSlot';
import { ensureBufferBytes } from '../../../../services/gpu/resources/ensureBufferBytes';
import type { FieldStageContext } from '../stages/@types/FieldStageContext';

/** Rewrites a component buffer whole, growing it first. An empty list still ensures the buffer exists: a galaxy with no dust or HII tier binds it anyway. */
export function uploadFieldComps(
  ctx: FieldStageContext,
  slot: BufferSlot,
  data: Float32Array,
): void {
  const buffer = ensureBufferBytes(ctx.device, slot, data.byteLength);
  if (data.byteLength > 0)
    ctx.device.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource);
}
