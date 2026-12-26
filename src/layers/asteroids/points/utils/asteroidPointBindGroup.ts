import type { AsteroidKeplerRows } from '../../kepler/@types/AsteroidKeplerRows';
import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { ASTEROID_POINTS_LAYOUT } from '../render/layouts/asteroidPointsLayout';

/** The group over the renderer's own buffers, `depthView` and the solver's `rows`; rebuilt when any of them is replaced. */
export function asteroidPointBindGroup(
  device: GPUDevice,
  uniforms: GPUBuffer,
  occluders: GPUBuffer,
  depthView: GPUTextureView,
  rows: AsteroidKeplerRows,
): GPUBindGroup {
  return bindGroup(device, ASTEROID_POINTS_LAYOUT, {
    occ: occluders,
    sceneDepth: depthView,
    params: uniforms,
    visible: rows.visible,
    visibleTags: rows.visibleTags,
    elementsA: rows.elementsA,
    extra: rows.extra,
  });
}
