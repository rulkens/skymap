import type { BindGroupLayoutSpec } from '../../../@types/rendering/pipelines/BindGroupLayoutSpec';

const cache = new WeakMap<GPUDevice, WeakMap<BindGroupLayoutSpec, GPUBindGroupLayout>>();

/** One layout object per spec per device. WebGPU accepts equal entries anyway; this only dedupes. */
export function bindGroupLayout(device: GPUDevice, spec: BindGroupLayoutSpec): GPUBindGroupLayout {
  let perDevice = cache.get(device);
  if (!perDevice) cache.set(device, (perDevice = new WeakMap()));
  let layout = perDevice.get(spec);
  if (!layout) {
    layout = device.createBindGroupLayout({ label: spec.label, entries: [...spec.entries] });
    perDevice.set(spec, layout);
  }
  return layout;
}
