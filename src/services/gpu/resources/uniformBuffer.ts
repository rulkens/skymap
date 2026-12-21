import type { UniformBufferSpec } from '../../../@types/rendering/resources/UniformBufferSpec';

/**
 * A uniform buffer of `bytes`, materialised to a `GPUBuffer` written by `queue.writeBuffer`; `initial`
 * is written once at creation. Give
 * `slots` when several draws before one submit each need their own copy (a capture sweep): one
 * buffer, a 256-byte stride per slot. Write it with `writeUniformBuffer(device, buffer, LAYOUT, values,
slot * UNIFORM_SLOT_STRIDE)`, which packs through a staging array it owns: no `scratch` in the Def.
 */
export function uniformBuffer(
  bytes: number,
  options: { readonly slots?: number; readonly initial?: ArrayBufferView } = {},
): UniformBufferSpec {
  return { kind: 'uniformBuffer', bytes, ...options };
}
