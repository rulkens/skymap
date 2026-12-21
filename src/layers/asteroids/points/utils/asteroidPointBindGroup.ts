import type { AsteroidKeplerRows } from '../../kepler/@types/AsteroidKeplerRows';
import type { AsteroidBindGroupCacheEntry } from '../@types/AsteroidBindGroupCacheEntry';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { ASTEROID_POINTS_LAYOUT } from '../render/layouts/asteroidPointsLayout';

// Keyed by the renderer's uniform buffer: a cache derived from GPU objects, rebuilt when the
// depth view or the solver's rows change.
const cache = new WeakMap<GPUBuffer, AsteroidBindGroupCacheEntry>();

/** The group over the renderer's own buffers, `depthView` and the solver's `rows`. */
export function asteroidPointBindGroup(
  device: GPUDevice,
  uniforms: GPUBuffer,
  occluders: GPUBuffer,
  depthView: GPUTextureView,
  rows: AsteroidKeplerRows,
): GPUBindGroup {
  const cached = cache.get(uniforms);
  if (cached !== undefined && cached.depthView === depthView && cached.rows === rows) {
    return cached.group;
  }
  const group = device.createBindGroup({
    label: 'asteroid-points-bg',
    layout: bindGroupLayout(device, ASTEROID_POINTS_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: occluders } },
      { binding: 1, resource: depthView },
      { binding: 2, resource: { buffer: uniforms } },
      { binding: 3, resource: { buffer: rows.visible } },
      { binding: 4, resource: { buffer: rows.visibleTags } },
      { binding: 5, resource: { buffer: rows.elementsA } },
      { binding: 6, resource: { buffer: rows.extra } },
    ],
  });
  cache.set(uniforms, { depthView, rows, group });
  return group;
}
