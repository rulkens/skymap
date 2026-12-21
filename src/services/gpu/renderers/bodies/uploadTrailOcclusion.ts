import type { OccluderSpheres } from '../../../../@types/rendering/OccluderSpheres';
import type { SampledDepthBinding } from '../../../../@types/rendering/SampledDepthBinding';
import { MAX_ORBIT_OCCLUDERS } from '../../../../data/bodies/orbitTrailConstants';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import { TRAIL_OCCLUSION_UNIFORMS } from './render/uniforms/trailOcclusionUniforms';

// A null frame arrives with the far-cleared placeholder view, so the fragment never reads these.
const NO_MATRIX: readonly number[] = new Array<number>(16).fill(0);
const NO_POSITION = [0, 0, 0] as const;

/**
 * Write the `OcclusionUniforms` block (the live spheres, then the sampled depth row's frame and the
 * viewport the fragment divides its pixel by) and upload it to `buffer`. Slots past `count` hold
 * whatever the occluder buffer does: the shader reads only the first `count`.
 */
export function uploadTrailOcclusion(
  device: GPUDevice,
  buffer: GPUBuffer,
  occluders: OccluderSpheres,
  depthFrame: SampledDepthBinding['frame'],
  viewportPx: ArrayLike<number>,
): void {
  writeUniformBuffer(device, buffer, TRAIL_OCCLUSION_UNIFORMS, {
    count: Math.min(occluders.count, MAX_ORBIT_OCCLUDERS),
    spheres: occluders.slotsKm,
    invMvp: depthFrame?.invMvp ?? NO_MATRIX,
    camPosKm: depthFrame?.camPosKm ?? NO_POSITION,
    viewportPx: [viewportPx[0]!, viewportPx[1]!],
  });
}
