import type { SampledDepthBinding } from '../../../../@types/rendering/SampledDepthBinding';
import { MAX_ORBIT_OCCLUDERS } from '../../../../data/bodies/orbitTrailConstants';
import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { TRAIL_OCCLUSION_UNIFORMS } from './data/trailOcclusionUniforms';

// Written and uploaded within one call, so one module-wide block is never read stale.
const words = new Float32Array(TRAIL_OCCLUSION_UNIFORMS.size / 4);
const views = new WeakMap<Float32Array, readonly Float32Array[]>();
// A null frame arrives with the far-cleared placeholder view, so the fragment never reads these.
const NO_MATRIX = new Float32Array(16);
const NO_POSITION = new Float32Array(3);

/** One vec4 view per sphere slot, made once per occluder buffer so a frame allocates nothing. */
function sphereViews(spheresKm: Float32Array): readonly Float32Array[] {
  let slots = views.get(spheresKm);
  if (slots === undefined) {
    slots = Array.from({ length: MAX_ORBIT_OCCLUDERS }, (_, i) =>
      spheresKm.subarray(i * 4, i * 4 + 4),
    );
    views.set(spheresKm, slots);
  }
  return slots;
}

/**
 * Write the `OcclusionUniforms` block (the live spheres, then the sampled depth row's frame and the
 * viewport the fragment divides its pixel by) and upload it to `buffer`. Slots past `count` hold
 * whatever the occluder buffer does: the shader reads only the first `count`.
 */
export function uploadTrailOcclusion(
  device: GPUDevice,
  buffer: GPUBuffer,
  occluders: { readonly count: number; readonly spheresKm: Float32Array },
  depthFrame: SampledDepthBinding['frame'],
  viewportPx: ArrayLike<number>,
): void {
  writeUniforms(TRAIL_OCCLUSION_UNIFORMS, words, {
    count: Math.min(occluders.count, MAX_ORBIT_OCCLUDERS),
    spheres: sphereViews(occluders.spheresKm),
    invMvp: depthFrame?.invMvp ?? NO_MATRIX,
    camPosKm: depthFrame?.camPosKm ?? NO_POSITION,
    viewportPx: [viewportPx[0]!, viewportPx[1]!],
  });
  device.queue.writeBuffer(buffer, 0, words);
}
