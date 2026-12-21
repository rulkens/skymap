import type { Ready } from '../../../../../@types/rendering/Ready';
import type { RingDef } from '../../@types/RingDef';
import type { RingUniformValues } from '../../@types/RingUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { RING_UNIFORMS } from '../../data/ringUniforms';

const scratch = new Float32Array(RING_UNIFORMS.size / 4);

/** Draw the ring into the open pass, once per frame (one non-dynamic uniform buffer). */
export function drawRing(
  pass: GPURenderPassEncoder,
  ring: Ready<RingDef>,
  uniforms: RingUniformValues,
): void {
  const { device, pipelines, resources } = ring;
  writeUniforms(RING_UNIFORMS, scratch, uniforms);
  device.queue.writeBuffer(resources.uniforms, 0, scratch);
  pass.setPipeline(pipelines.ring);
  pass.setBindGroup(0, bodyMapBindGroup(device, resources.maps, resources.uniforms));
  drawMesh(pass, resources.mesh);
}
