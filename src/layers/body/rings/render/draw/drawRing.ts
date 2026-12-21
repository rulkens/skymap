import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { RingDef } from '../../@types/RingDef';
import type { RingUniformValues } from '../../@types/RingUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { RING_UNIFORMS } from '../../data/ringUniforms';

/** Draw the ring into the open pass, once per frame (one non-dynamic uniform buffer). */
export const drawRing: DrawFn<RingDef, [uniforms: RingUniformValues]> = (pass, ring, uniforms) => {
  const { device, pipelines, resources } = ring;
  writeUniformBuffer(device, resources.uniforms, RING_UNIFORMS, uniforms);
  pass.setPipeline(pipelines.ring);
  pass.setBindGroup(0, bodyMapBindGroup(device, resources.maps, resources.uniforms));
  drawMesh(pass, resources.mesh);
};
