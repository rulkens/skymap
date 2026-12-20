/**
 * createFocusUniformBuffer — allocate the single engine-owned focus
 * uniform (buffer + bind group + scratch packer). One structure is focused at a
 * time, so one instance lives on `state.gpu.focusUniform`; `renderFrame`
 * writes it once per frame and every focus-aware pipeline (points, the
 * impostor disks, and the pick pass) binds its bind group.
 *
 * ## Why this is the only place that packs FocusUniforms
 *
 * The 32-byte block is laid out as a `vec4 centerApparent` (xyz = centre Mpc,
 * w = apparentRadiusMpc) followed by `blend`, `physicalRadiusMpc`, and two
 * pad words. The vec4 (rather
 * than a `vec3` + separate `f32`) is deliberate: WGSL packs a scalar that
 * follows a `vec3<f32>` into the vec3's empty 4th lane at byte 12, but a
 * naive std140-style CPU packer pads the vec3 to 16 bytes — a one-slot skew
 * that silently corrupts every field after it. Encoding that subtlety in one
 * factory keeps it from being re-derived per pipeline. See
 * `lib/focusUniforms.wesl`.
 */

import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { FOCUS_UNIFORMS_LAYOUT } from '../bindGroupLayouts/focusUniforms';
import type { FocusUniformsValue } from '../../../@types/rendering/FocusUniformsValue';
import type { FocusUniformBuffer } from '../../../@types/rendering/FocusUniformBuffer';

/** Byte size of the FocusUniforms block — see the module docblock for the layout. */
const FOCUS_UNIFORM_BYTES = 32;

export function createFocusUniformBuffer(device: GPUDevice, label = 'focus'): FocusUniformBuffer {
  const buffer = device.createBuffer({
    label: `${label}-focus-uniform`,
    size: FOCUS_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bindGroup = device.createBindGroup({
    label: `${label}-focus-bg`,
    layout: bindGroupLayout(device, FOCUS_UNIFORMS_LAYOUT),
    entries: [{ binding: 0, resource: { buffer } }],
  });

  // Reusable scratch: f32 for centre/radius/blend/inner. Pad words [6..7] stay zero.
  const scratch = new ArrayBuffer(FOCUS_UNIFORM_BYTES);
  const f32 = new Float32Array(scratch);

  function write(focus: FocusUniformsValue): void {
    f32[0] = focus.center[0];
    f32[1] = focus.center[1];
    f32[2] = focus.center[2];
    f32[3] = focus.apparentRadiusMpc; // vec4 .w (apparent/outer radius)
    f32[4] = focus.blend;
    f32[5] = focus.physicalRadiusMpc; // smoothstep inner edge (core radius)
    device.queue.writeBuffer(buffer, 0, scratch);
  }

  return {
    bindGroup,
    write,
    destroy(): void {
      buffer.destroy();
    },
  };
}
