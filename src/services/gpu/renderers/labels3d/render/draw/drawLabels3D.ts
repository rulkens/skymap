import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { Label3DDef } from '../../@types/Label3DDef';
import VERTEX from '../../../../shaders/labels3d/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { texture2dArrayView } from '../../../../resources/texture2dArrayView';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { LABEL3D_LAYOUT } from '../layouts/label3DLayout';

const CAMERA = VERTEX.structs.CameraOnlyUniforms.uniform;

/** Draw the `glyphCount` instances the last `uploadLabels3D` wrote, additively. */
export const drawLabels3D: DrawFn<
  Label3DDef,
  [glyphCount: number, viewProj: Float32Array, viewportPx: Vec2, pxPerRad: number]
> = (pass, labels, glyphCount, viewProj, viewportPx, pxPerRad) => {
  if (glyphCount === 0) return;
  const { device, pipelines, resources } = labels;

  writeUniformBuffer(device, resources.uniforms, CAMERA, {
    cam: { viewProj, viewportPx, pxPerRad },
  });

  pass.setPipeline(pipelines.glyphs);
  pass.setBindGroup(
    0,
    bindGroup(device, LABEL3D_LAYOUT, {
      uniforms: resources.uniforms,
      labels: resources.labels,
      atlas: texture2dArrayView(resources.atlas),
      atlasSampler: resources.sampler,
    }),
  );
  pass.setVertexBuffer(0, resources.corners);
  pass.setVertexBuffer(1, resources.instances);
  pass.draw(4, glyphCount, 0, 0);
};
