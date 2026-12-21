import type { ResizableBufferSpec } from '../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../@types/rendering/resources/UniformBufferSpec';

/**
 * A uniform buffer of `bytes`, materialised to a `GPUBuffer` written by `queue.writeBuffer`; `initial`
 * is written once at creation. Give `slots` when several draws before one submit each need their
 * own copy (a capture sweep): one buffer, a 256-byte stride per slot. Write it with
 * `writeUniformBuffer(device, buffer, LAYOUT, values, slot * UNIFORM_SLOT_STRIDE)`, which packs
 * through a staging array it owns: no `scratch` in the Def. `{ resizable: true }` when the size
 * arrives with the data.
 */
export function uniformBuffer(
  bytes: number,
  options?: { readonly slots?: number; readonly initial?: ArrayBufferView },
): UniformBufferSpec;
export function uniformBuffer(options: {
  readonly resizable: true;
  readonly initialBytes?: number;
}): ResizableBufferSpec;
export function uniformBuffer(
  first: number | { readonly resizable: true; readonly initialBytes?: number },
  options: { readonly slots?: number; readonly initial?: ArrayBufferView } = {},
): UniformBufferSpec | ResizableBufferSpec {
  return typeof first === 'number'
    ? { kind: 'uniformBuffer', bytes: first, ...options }
    : { kind: 'uniformBuffer', ...first };
}
