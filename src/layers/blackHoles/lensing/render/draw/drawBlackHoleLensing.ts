import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { BlackHoleLensingUniformValues } from '../../@types/BlackHoleLensingUniformValues';
import type { BlackHoleLensingDef } from '../../@types/BlackHoleLensingDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { BLACK_HOLE_LENSING_UNIFORMS } from '../uniforms/blackHoleLensingUniforms';
import { BLACK_HOLE_LENSING_LAYOUT } from '../layouts/blackHoleLensingLayout';

/**
 * Draw the lens triangle into the current (depthless, premultiplied-OVER) pass. `values` are
 * the frame's `BlackHoleLensingUniforms`; `skyCubemapView` is this frame's cube view of the
 * `sky-cubemap` target, read fresh by the caller (a `reconcile` replaces it), so a changed
 * view simply keys a new bind group.
 */
export const drawBlackHoleLensing: DrawFn<
  BlackHoleLensingDef,
  [values: BlackHoleLensingUniformValues, skyCubemapView: GPUTextureView]
> = (pass, lens, values, skyCubemapView) => {
  const { device, pipelines, resources } = lens;
  writeUniformBuffer(device, resources.uniforms, BLACK_HOLE_LENSING_UNIFORMS, values);
  pass.setPipeline(pipelines.lens);
  pass.setBindGroup(
    0,
    bindGroup(device, BLACK_HOLE_LENSING_LAYOUT, {
      uniforms: resources.uniforms,
      lutTex: resources.lutTexture,
      skyTex: skyCubemapView,
      skySampler: resources.sampler,
    }),
  );
  // Three vertices, one fullscreen triangle: the vertex stage derives each corner's ray from
  // this view's own frustum tangents.
  pass.draw(3);
};
