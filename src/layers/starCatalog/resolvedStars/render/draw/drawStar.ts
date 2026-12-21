import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { Ready } from '../../../../../@types/rendering/Ready';
import type { StarDef } from '../../@types/StarDef';
import { bufferBindGroup } from '../../../../../services/gpu/resources/bufferBindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import VERTEX from '../../../../../services/gpu/shaders/bodies/star/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { STAR_LAYOUT } from '../layouts/starLayout';

/**
 * Draw the star into the current depth-tested, OVER-blended pass. `mvp` is the column-major
 * mat4 folding model scale, translate, view and projection; `color` the spectral tint in linear
 * RGB (the shader applies the HDR multiplier); `opacity` the straight alpha. Once per frame.
 */
export function drawStar(
  pass: GPURenderPassEncoder,
  star: Ready<StarDef>,
  mvp: Float32Array,
  color: Vec3,
  opacity: number,
): void {
  const { device, pipelines, resources } = star;
  writeUniformBuffer(device, resources.uniforms, VERTEX.structs.TintedSphereUniforms.uniform, {
    mvp,
    tint: color,
    opacity,
  });
  pass.setPipeline(pipelines.sphere);
  pass.setBindGroup(0, bufferBindGroup(device, STAR_LAYOUT, resources.uniforms));
  drawMesh(pass, resources.mesh);
}
