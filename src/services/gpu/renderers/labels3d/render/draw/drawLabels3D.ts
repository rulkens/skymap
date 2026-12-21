import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { Label3DDef } from '../../@types/Label3DDef';
import VERTEX from '../../../../shaders/labels3d/vertex.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { texture2dArrayView } from '../../../../resources/texture2dArrayView';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { LABEL3D_LAYOUT } from '../layouts/label3DLayout';

const CAMERA = VERTEX.structs.CameraOnlyUniforms.uniform;
const CAMERA_SCRATCH = new Float32Array(CAMERA.size / 4);

/** Draw the `glyphCount` instances the last `uploadLabels3D` wrote, additively. */
export const drawLabels3D: DrawFn<
  Label3DDef,
  [glyphCount: number, viewProj: Float32Array, viewportPx: Vec2, pxPerRad: number]
> = (pass, labels, glyphCount, viewProj, viewportPx, pxPerRad) => {
  if (glyphCount === 0) return;
  const { device, pipelines, resources } = labels;

  writeUniforms(CAMERA, CAMERA_SCRATCH, { cam: { viewProj, viewportPx, pxPerRad } });
  device.queue.writeBuffer(resources.uniforms, 0, CAMERA_SCRATCH);

  pass.setPipeline(pipelines.glyphs);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      LABEL3D_LAYOUT,
      resources.uniforms,
      resources.labels,
      texture2dArrayView(resources.atlas),
      resources.sampler,
    ),
  );
  pass.setVertexBuffer(0, resources.corners);
  pass.setVertexBuffer(1, resources.instances);
  pass.draw(4, glyphCount, 0, 0);
};
