import type { SatelliteBindGroupCacheEntry } from '../@types/SatelliteBindGroupCacheEntry';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { SATELLITE_POINTS_LAYOUT } from '../render/layouts/satellitePointsLayout';

// Keyed by the caller's uniform buffer: a cache derived from GPU objects, rebuilt when the
// depth view changes.
const cache = new WeakMap<GPUBuffer, SatelliteBindGroupCacheEntry>();

/** The group over a renderer's own uniform and occluder buffers, `depthView` and the dots' profile table. */
export function satellitePointBindGroup(
  device: GPUDevice,
  uniforms: GPUBuffer,
  occluders: GPUBuffer,
  profiles: GPUBuffer,
  depthView: GPUTextureView,
): GPUBindGroup {
  const cached = cache.get(uniforms);
  if (cached !== undefined && cached.depthView === depthView) return cached.group;
  const group = device.createBindGroup({
    label: 'satellite-points-bg',
    layout: bindGroupLayout(device, SATELLITE_POINTS_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: occluders } },
      { binding: 1, resource: depthView },
      { binding: 2, resource: { buffer: uniforms } },
      { binding: 3, resource: { buffer: profiles } },
    ],
  });
  cache.set(uniforms, { depthView, group });
  return group;
}
