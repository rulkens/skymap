import { cachedBindGroup } from '../../../../services/gpu/resources/cachedBindGroup';
import { SATELLITE_POINTS_LAYOUT } from '../render/layouts/satellitePointsLayout';

/** The group over a renderer's own uniform and occluder buffers, `depthView` and the dots' profile table. */
export function satellitePointBindGroup(
  device: GPUDevice,
  uniforms: GPUBuffer,
  occluders: GPUBuffer,
  profiles: GPUBuffer,
  depthView: GPUTextureView,
): GPUBindGroup {
  return cachedBindGroup(device, SATELLITE_POINTS_LAYOUT, occluders, depthView, uniforms, profiles);
}
