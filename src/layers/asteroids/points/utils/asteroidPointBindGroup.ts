import type { AsteroidKeplerRows } from '../../kepler/@types/AsteroidKeplerRows';
import { cachedBindGroup } from '../../../../services/gpu/resources/cachedBindGroup';
import { ASTEROID_POINTS_LAYOUT } from '../render/layouts/asteroidPointsLayout';

/** The group over the renderer's own buffers, `depthView` and the solver's `rows`; rebuilt when any of them is replaced. */
export function asteroidPointBindGroup(
  device: GPUDevice,
  uniforms: GPUBuffer,
  occluders: GPUBuffer,
  depthView: GPUTextureView,
  rows: AsteroidKeplerRows,
): GPUBindGroup {
  return cachedBindGroup(
    device,
    ASTEROID_POINTS_LAYOUT,
    occluders,
    depthView,
    uniforms,
    rows.visible,
    rows.visibleTags,
    rows.elementsA,
    rows.extra,
  );
}
