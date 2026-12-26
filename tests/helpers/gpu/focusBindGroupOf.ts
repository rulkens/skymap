import { bindGroupLayout } from '../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../src/services/gpu/bindGroupLayouts/focusUniforms';

/** The engine's shared focus bind group, built from the canonical layout so pass encoders accept it. */
export function focusBindGroupOf(device: GPUDevice): GPUBindGroup {
  return device.createBindGroup({
    layout: bindGroupLayout(device, FOCUS_UNIFORMS_LAYOUT),
    entries: [
      {
        binding: 0,
        resource: { buffer: device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM }) },
      },
    ],
  });
}
