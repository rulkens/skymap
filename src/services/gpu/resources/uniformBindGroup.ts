import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { cachedBindGroup } from './cachedBindGroup';

/** The group-0 bind group of a layout whose bindings 0..n-1 are uniform buffers, cached on `buffers[0]`. */
export function uniformBindGroup(
  device: GPUDevice,
  layout: BindGroupLayoutSpec,
  ...buffers: readonly GPUBuffer[]
): GPUBindGroup {
  return cachedBindGroup(buffers[0]!, () =>
    device.createBindGroup({
      label: `${layout.label}-group`,
      layout: bindGroupLayout(device, layout),
      entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
    }),
  );
}
