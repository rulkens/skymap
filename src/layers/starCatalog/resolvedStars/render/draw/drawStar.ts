import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { StarDef } from '../../@types/StarDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawMesh } from '../../../../../services/gpu/resources/drawMesh';
import VERTEX from '../../../../../services/gpu/shaders/bodies/star/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { STAR_LAYOUT } from '../layouts/starLayout';

/**
 * Draw the star into the current depth-tested, OVER-blended pass. `mvp` is the column-major
 * mat4 folding model scale, translate, view and projection; `color` the spectral tint in linear
 * RGB (the shader applies the HDR multiplier); `opacity` the straight alpha.
 */
export const drawStar: DrawFn<StarDef, [mvp: Float32Array, color: Vec3, opacity: number]> = (
  pass,
  star,
  mvp,
  color,
  opacity,
) => {
  const { device, pipelines, resources } = star;
  writeUniformBuffer(device, resources.uniforms, VERTEX.structs.TintedSphereUniforms.uniform, {
    mvp,
    tint: color,
    opacity,
  });
  pass.setPipeline(pipelines.sphere);
  pass.setBindGroup(0, bindGroup(device, STAR_LAYOUT, { uniforms: resources.uniforms }));
  drawMesh(pass, resources.mesh);
};
