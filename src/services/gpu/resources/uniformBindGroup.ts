import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';

const cache = new WeakMap<GPUBuffer, GPUBindGroup>();

/**
 * The group-0 bind group of a layout whose bindings 0..n-1 are uniform buffers, made once and
 * keyed on `buffers[0]`: a renderer owns its buffers for life, so a draw asks every frame and
 * allocates nothing after the first.
 */
export function uniformBindGroup(
  device: GPUDevice,
  layout: BindGroupLayoutSpec,
  ...buffers: readonly GPUBuffer[]
): GPUBindGroup {
  let group = cache.get(buffers[0]!);
  if (!group) {
    group = device.createBindGroup({
      label: `${layout.label}-group`,
      layout: bindGroupLayout(device, layout),
      entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    cache.set(buffers[0]!, group);
  }
  return group;
}
