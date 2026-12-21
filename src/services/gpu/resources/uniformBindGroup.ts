import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';

const cache = new WeakMap<GPUBuffer, GPUBindGroup>();

/**
 * The group-0 bind group of a layout that holds one uniform buffer at binding 0, made once per
 * buffer: a draw asks every frame and allocates nothing after the first.
 */
export function uniformBindGroup(
  device: GPUDevice,
  layout: BindGroupLayoutSpec,
  uniforms: GPUBuffer,
): GPUBindGroup {
  let group = cache.get(uniforms);
  if (!group) {
    group = device.createBindGroup({
      label: `${layout.label}-group`,
      layout: bindGroupLayout(device, layout),
      entries: [{ binding: 0, resource: { buffer: uniforms } }],
    });
    cache.set(uniforms, group);
  }
  return group;
}
