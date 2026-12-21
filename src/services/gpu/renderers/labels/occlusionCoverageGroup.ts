/**
 * occlusionCoverageGroup — the shared group(1) occlusion joint that the
 * overlay renderers (labels, marker lines, selection ring) bind so their
 * fragments fall off where the foreground bodies already cover the background.
 *
 * ### The two halves of one contract
 *
 * This descriptor and the three `@group(1)` declarations in
 * `shaders/lib/sceneDepth.wesl` are two halves of ONE contract: a
 * fragment-visible colour texture at binding 0, the sampled scene depth at
 * binding 1, and the km frame that unprojects it at binding 2. A drift between
 * them (wrong group index, wrong sample type, wrong visibility) is a
 * device-only pipeline-validation error that a headless suite never reaches —
 * so `occlusionCoverageGroup.test.ts` pins the descriptor's shape on the CPU.
 * The group INDEX is exported as a named constant, not spelled `1` inline at
 * each `setBindGroup`, so the two ends can never silently disagree.
 *
 * `foreground:0`'s alpha, not its depth, is the COVERAGE signal: each
 * painter-chain row clears its own depth (spec §7.3), so the shared depth
 * buffer only ever holds the LAST row's value and is unusable for
 * cross-row occlusion. Alpha survives across rows (colour loads, not
 * clears, between chain steps) and accumulates under OVER compositing —
 * `sceneTransmittance` reads it as the overlay's attenuation factor. Bindings
 * 1–2 answer a different question: WHICH SIDE of that one row's terrain the
 * overlay's own subject is on, which alpha alone cannot say.
 *
 * ### Why the bind group is rebuilt every frame
 *
 * `createOcclusionCoverageBindGroup` mirrors the per-frame builder in
 * `drawUpsample`: the colour view it wraps is recreated on
 * every `renderTargets.reconcile()`, so a cached bind group would eventually
 * reference a destroyed view. One bind-group allocation per frame is negligible
 * next to the caption pass it carries, and it sidesteps that trap entirely.
 */

import type { SampledDepthSceneOcclusion } from '../../../../@types/rendering/SampledDepthSceneOcclusion';
import type { SampledDepthKmFrame } from '../../../../@types/rendering/SampledDepthKmFrame';
import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX_OCCLUDE from '../../shaders/labels/vertexOcclude.wesl?static';
import FRAGMENT_OCCLUDE from '../../shaders/labels/fragmentOcclude.wesl?static';
import RING_OCCLUDE from '../../shaders/selectionRing/fragmentOcclude.wesl?static';
import MASK_VERTEX from '../../shaders/occlusionMask/vertex.wesl?static';
import MASK_FRAGMENT from '../../shaders/occlusionMask/fragment.wesl?static';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import { bindGroup } from '../../resources/bindGroup';
import { gpuBuffer } from '../../resources/gpuBuffer';

// The group index the overlay pipelines bind this joint at, named once so `setBindGroup` and the
// `@group(1)` in sceneDepth.wesl share one source of truth.
export const OCCLUSION_COVERAGE_GROUP_INDEX = 1;

// Read via `textureLoad` at both stages (the labels' `vsOcclude` samples the depth at the subject's anchor).
export const OCCLUSION_COVERAGE_LAYOUT = bindGroupLayoutOf(
  [VERTEX_OCCLUDE, FRAGMENT_OCCLUDE, RING_OCCLUDE, MASK_VERTEX, MASK_FRAGMENT],
  1,
  {
    // The scene colour is rgba16float, which is not filterable: textureLoad only.
    sceneColorTex: { sampleType: 'unfilterable-float' },
  },
);

/**
 * Byte offsets of the binding-2 uniform, mirroring `SampledDepthFrame` in
 * `shaders/lib/sceneDepth.wesl`. Named rather than inline because a silent
 * drift here writes the camera where the shader reads padding. The
 * `vec3` ends at 76 and the following `vec2` aligns to 8, so 80, and WGSL
 * rounds the struct up to its 16-byte alignment.
 */
export const OCCLUSION_DEPTH_INV_MVP_OFFSET = 0;
export const OCCLUSION_DEPTH_CAM_POS_OFFSET = 64; // mat4x4<f32>
export const OCCLUSION_DEPTH_VIEWPORT_OFFSET = 80;
export const OCCLUSION_DEPTH_UNIFORM_BYTES = 96;

/** Upload the binding-2 record. A null frame always arrives with the
 *  far-cleared placeholder view, so the shader never reads invMvp/camPosKm
 *  in that case: only the viewport is written then. */
export function writeOcclusionDepthFrame(
  device: GPUDevice,
  buffer: GPUBuffer,
  frame: SampledDepthKmFrame | null,
  viewportPx: Readonly<Vec2>,
): void {
  if (frame !== null) {
    const camera = new Float32Array(OCCLUSION_DEPTH_VIEWPORT_OFFSET / 4);
    camera.set(frame.invMvp, OCCLUSION_DEPTH_INV_MVP_OFFSET / 4);
    camera.set(frame.camPosKm, OCCLUSION_DEPTH_CAM_POS_OFFSET / 4);
    device.queue.writeBuffer(buffer, 0, camera);
  }
  device.queue.writeBuffer(
    buffer,
    OCCLUSION_DEPTH_VIEWPORT_OFFSET,
    new Float32Array([viewportPx[0], viewportPx[1]]),
  );
}

/** The group-1 bind group for `scene`; a resized target's new views make a new group. */
export function createOcclusionCoverageBindGroup(
  device: GPUDevice,
  scene: SampledDepthSceneOcclusion,
  frameBuffer: GPUBuffer,
): GPUBindGroup {
  return bindGroup(device, OCCLUSION_COVERAGE_LAYOUT, {
    sceneColorTex: scene.colorView,
    sceneDepthTex: scene.depthView,
    depthFrame: frameBuffer,
  });
}

/** The binding-2 buffer an occluding renderer owns, one per instance. */
export function createOcclusionDepthFrameBuffer(device: GPUDevice, label: string): GPUBuffer {
  return gpuBuffer(
    device,
    label,
    GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    OCCLUSION_DEPTH_UNIFORM_BYTES,
  );
}
