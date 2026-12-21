import type { Ready } from '../../../../../@types/rendering/Ready';
import type { BlackHoleLensingDef } from '../../@types/BlackHoleLensingDef';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { BLACK_HOLE_LENSING_LAYOUT } from '../layouts/blackHoleLensingLayout';

/**
 * Draw the lens triangle into the current (depthless, premultiplied-OVER) pass. `uniforms` is
 * the packed `BlackHoleLensingUniforms`; `skyCubemapView` is this frame's cube view of the
 * `sky-cubemap` target, read fresh by the caller (a `reconcile` replaces it), so a changed
 * view simply keys a new bind group.
 */
export function drawBlackHoleLensing(
  pass: GPURenderPassEncoder,
  lens: Ready<BlackHoleLensingDef>,
  uniforms: Float32Array,
  skyCubemapView: GPUTextureView,
): void {
  const { device, pipelines, resources } = lens;
  device.queue.writeBuffer(resources.uniforms, 0, uniforms);
  pass.setPipeline(pipelines.lens);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      BLACK_HOLE_LENSING_LAYOUT,
      resources.uniforms,
      resources.lutTexture,
      skyCubemapView,
      resources.sampler,
    ),
  );
  // Three vertices, one fullscreen triangle: the vertex stage derives each corner's ray from
  // this view's own frustum tangents.
  pass.draw(3);
}
