import type { BindGroupLayoutSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';

// One group per buffer: a buffer is only ever bound through one layout here. Weak, so an
// unloaded catalog's buffer takes its group with it.
const groups = new WeakMap<GPUBuffer, GPUBindGroup>();

/** The single-binding group over `buffer` (binding 0) through `layout`, made on first use. */
export function uniformBindGroup(
  device: GPUDevice,
  layout: BindGroupLayoutSpec,
  buffer: GPUBuffer,
): GPUBindGroup {
  let group = groups.get(buffer);
  if (group === undefined) {
    group = device.createBindGroup({
      label: `${buffer.label}-bg`,
      layout: bindGroupLayout(device, layout),
      entries: [{ binding: 0, resource: { buffer } }],
    });
    groups.set(buffer, group);
  }
  return group;
}
