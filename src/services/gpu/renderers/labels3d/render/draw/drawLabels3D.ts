import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { Label3DDef } from '../../@types/Label3DDef';
import VERTEX from '../../../../shaders/labels3d/vertex.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { LABEL3D_LAYOUT } from '../layouts/label3DLayout';

const CAMERA = VERTEX.structs.Uniforms.uniform;
const CAMERA_SCRATCH = new Float32Array(CAMERA.size / 4);

/** Draw the `glyphCount` instances the last `uploadLabels3D` wrote, additively. */
export function drawLabels3D(
  pass: GPURenderPassEncoder,
  labels: Ready<Label3DDef>,
  glyphCount: number,
  viewProj: Float32Array,
  viewportPx: Vec2,
  pxPerRad: number,
): void {
  if (glyphCount === 0) return;
  const { device, pipelines, resources } = labels;

  writeUniforms(CAMERA, CAMERA_SCRATCH, { cam: { viewProj, viewportPx, pxPerRad } });
  device.queue.writeBuffer(resources.uniforms, 0, CAMERA_SCRATCH);

  pass.setPipeline(pipelines.glyphs);
  pass.setBindGroup(
    0,
    cachedBindGroup(resources.uniforms, () =>
      device.createBindGroup({
        label: 'label3d-bg',
        layout: bindGroupLayout(device, LABEL3D_LAYOUT),
        entries: [
          { binding: 0, resource: { buffer: resources.uniforms } },
          { binding: 1, resource: { buffer: resources.labels } },
          { binding: 2, resource: resources.atlas.createView({ dimension: '2d-array' }) },
          { binding: 3, resource: resources.sampler },
        ],
      }),
    ),
  );
  pass.setVertexBuffer(0, resources.corners);
  pass.setVertexBuffer(1, resources.instances);
  pass.draw(4, glyphCount, 0, 0);
}
