import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodyGlintDef } from '../../@types/BodyGlintDef';
import VERTEX from '../../../../shaders/bodies/bodyGlint/vertex.wesl?static';
import { BODY_GLINT_INSTANCE_FLOATS } from '../../../../../../data/rendering/bodyGlintInstanceFloats';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { MAX_GLINTS } from '../../data/maxGlints';
import { BODY_GLINT_LAYOUT } from '../layouts/bodyGlintLayout';

// Written and uploaded within one call, so one scratch serves every instance.
const CAMERA_SCRATCH = new Float32Array(VERTEX.structs.CameraUniforms.uniform.size / 4);

/**
 * Draw the first `count` records of `instances` (position f32x3 camera-relative, colour f32x3,
 * brightness f32) as billboards; `viewProj` is rebased into the same camera-relative frame.
 * `count` is clamped to the buffer; zero draws nothing.
 */
export const drawBodyGlints: DrawFn<
  BodyGlintDef,
  [
    instances: Float32Array,
    count: number,
    viewProj: Float32Array,
    viewportPx: Vec2,
    pxPerRad: number,
  ]
> = (pass, glints, instances, count, viewProj, viewportPx, pxPerRad) => {
  const n = Math.min(Math.max(count, 0), MAX_GLINTS);
  if (n === 0) return;
  const { device, pipelines, resources } = glints;

  writeUniforms(VERTEX.structs.CameraUniforms.uniform, CAMERA_SCRATCH, {
    viewProj,
    viewportPx,
    pxPerRad,
  });
  device.queue.writeBuffer(resources.uniforms, 0, CAMERA_SCRATCH);
  device.queue.writeBuffer(resources.instances, 0, instances, 0, n * BODY_GLINT_INSTANCE_FLOATS);

  pass.setPipeline(pipelines.glints);
  pass.setBindGroup(0, cachedBindGroup(device, BODY_GLINT_LAYOUT, resources.uniforms));
  pass.setVertexBuffer(0, resources.instances);
  pass.draw(6, n);
};
