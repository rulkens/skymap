import type { SamplerSpec } from '../../../@types/rendering/resources/SamplerSpec';

const cache = new WeakMap<GPUDevice, WeakMap<SamplerSpec, GPUSampler>>();

/** One sampler per spec per device. Samplers are not destroyed: they are cheap and shared across renderers. */
export function sampler(device: GPUDevice, spec: SamplerSpec): GPUSampler {
  let perDevice = cache.get(device);
  if (!perDevice) cache.set(device, (perDevice = new WeakMap()));
  let made = perDevice.get(spec);
  if (!made) {
    made = device.createSampler({ label: spec.label, ...spec.descriptor });
    perDevice.set(spec, made);
  }
  return made;
}
