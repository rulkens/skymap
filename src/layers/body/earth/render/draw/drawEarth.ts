import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { EarthDef } from '../../@types/EarthDef';
import type { EarthSurfaceUniformValues } from '../../@types/EarthSurfaceUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { EARTH_SURFACE_UNIFORMS } from '../uniforms/earthSurfaceUniforms';

/** Draws the Earth with this frame's `uniforms`; `mirrored` when the view flips winding. */
export const drawEarth: DrawFn<
  EarthDef,
  [uniforms: EarthSurfaceUniformValues, mirrored: boolean]
> = (pass, earth, uniforms, mirrored) => {
  const { device, pipelines, resources } = earth;
  writeUniformBuffer(device, resources.uniforms, EARTH_SURFACE_UNIFORMS, uniforms);
  pass.setPipeline(mirrored ? pipelines.front : pipelines.back);
  pass.setBindGroup(0, bodyMapBindGroup(device, resources.maps, resources.uniforms));
  const { positions, uvs, tangents, indices } = resources;
  // Unallocated until `uploadEarthMesh` ran: draw nothing rather than a half-bound globe.
  if (!positions.current || !uvs.current || !tangents.current || !indices.current) return;
  pass.setVertexBuffer(0, positions.current);
  pass.setVertexBuffer(1, uvs.current);
  pass.setVertexBuffer(2, tangents.current);
  pass.setIndexBuffer(indices.current, 'uint32');
  pass.drawIndexed(indices.current.size / Uint32Array.BYTES_PER_ELEMENT);
};
