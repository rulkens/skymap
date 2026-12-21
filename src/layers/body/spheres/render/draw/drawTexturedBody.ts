import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { TexturedBodyDef } from '../../@types/TexturedBodyDef';
import type { TexturedBodyId } from '../../@types/TexturedBodyId';
import type { TexturedBodyUniformValues } from '../../@types/TexturedBodyUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { TEXTURED_BODY_UNIFORMS } from '../../data/texturedBodyUniforms';
import { texturedBodyResourcesOf } from '../../utils/texturedBodyResourcesOf';

const scratch = new Float32Array(TEXTURED_BODY_UNIFORMS.size / 4);

/**
 * Draw one body into the current pass, at most once per frame. Per-body buffer: `writeBuffer`
 * interleaved with `submit` does not preserve order, so a shared one would let a later body's
 * write decide this matrix.
 */
export const drawTexturedBody: DrawFn<
  TexturedBodyDef,
  [bodyId: TexturedBodyId, uniforms: TexturedBodyUniformValues]
> = (pass, body, bodyId, uniforms) => {
  const { device, pipelines, resources } = body;
  const own = texturedBodyResourcesOf(body, bodyId);
  writeUniforms(TEXTURED_BODY_UNIFORMS, scratch, uniforms);
  device.queue.writeBuffer(own.uniforms, 0, scratch);
  pass.setPipeline(pipelines.body);
  pass.setBindGroup(0, bodyMapBindGroup(device, own.maps, own.uniforms));
  drawMesh(pass, resources.mesh);
};
