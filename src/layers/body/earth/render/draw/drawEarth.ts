import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { EarthDef } from '../../@types/EarthDef';
import type { EarthSurfaceUniformValues } from '../../@types/EarthSurfaceUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { EARTH_SURFACE_UNIFORMS } from '../../data/earthSurfaceUniforms';

/**
 * Draw the Earth into the current pass, once per frame (one non-dynamic uniform buffer).
 * `mirrored` is `viewFlipsWinding`.
 */
export const drawEarth: DrawFn<
  EarthDef,
  [uniforms: EarthSurfaceUniformValues, mirrored: boolean]
> = (pass, earth, uniforms, mirrored) => {
  const { device, pipelines, resources } = earth;
  writeUniformBuffer(device, resources.uniforms, EARTH_SURFACE_UNIFORMS, uniforms);
  pass.setPipeline(mirrored ? pipelines.front : pipelines.back);
  pass.setBindGroup(0, bodyMapBindGroup(device, resources.maps, resources.uniforms));
  drawMesh(pass, resources.mesh);
};
