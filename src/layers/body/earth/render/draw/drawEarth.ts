import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { EarthDef } from '../../@types/EarthDef';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';

/**
 * Draw the Earth into the current pass. `uniforms` is the length-36 Float32Array from
 * `packEarthSurfaceUniforms`; `mirrored` is `viewFlipsWinding`. Once per frame.
 */
export const drawEarth: DrawFn<EarthDef, [uniforms: Float32Array, mirrored: boolean]> = (
  pass,
  earth,
  uniforms,
  mirrored,
) => {
  const { device, pipelines, resources } = earth;
  device.queue.writeBuffer(resources.uniforms, 0, uniforms as GPUAllowSharedBufferSource);
  pass.setPipeline(mirrored ? pipelines.front : pipelines.back);
  pass.setBindGroup(0, bodyMapBindGroup(device, resources.maps, resources.uniforms));
  drawMesh(pass, resources.mesh);
};
