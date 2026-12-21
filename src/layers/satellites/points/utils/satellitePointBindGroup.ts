import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { SATELLITE_POINTS_LAYOUT } from '../render/layouts/satellitePointsLayout';

/** The group over a renderer's own uniform and occluder buffers, `depthView` and the dots' profile table. */
export function satellitePointBindGroup(
  device: GPUDevice,
  uniforms: GPUBuffer,
  occluders: GPUBuffer,
  profiles: GPUBuffer,
  depthView: GPUTextureView,
): GPUBindGroup {
  return bindGroup(device, SATELLITE_POINTS_LAYOUT, {
    occ: occluders,
    sceneDepth: depthView,
    uniforms,
    profiles,
  });
}
