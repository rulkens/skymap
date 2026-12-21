import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { TexturedBodyDef } from '../../@types/TexturedBodyDef';
import type { TexturedBodyId } from '../../@types/TexturedBodyId';
import type { TexturedBodyUniformValues } from '../../@types/TexturedBodyUniformValues';
import { bodyMapBindGroup } from '../../../../../services/gpu/resources/bodyMapBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { TEXTURED_BODY_UNIFORMS } from '../../data/texturedBodyUniforms';
import { texturedBodyResourcesOf } from '../../utils/texturedBodyResourcesOf';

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
  writeUniformBuffer(device, own.uniforms, TEXTURED_BODY_UNIFORMS, uniforms);
  pass.setPipeline(pipelines.body);
  pass.setBindGroup(0, bodyMapBindGroup(device, own.maps, own.uniforms));
  drawMesh(pass, resources.mesh);
};
