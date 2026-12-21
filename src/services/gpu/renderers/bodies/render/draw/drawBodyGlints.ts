import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BodyGlint } from '../../../../../../@types/rendering/BodyGlint';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodyGlintDef } from '../../@types/BodyGlintDef';
import VERTEX from '../../../../shaders/bodies/bodyGlint/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { writeVertices } from '../../../../../../utils/gpu/writeVertices';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { MAX_GLINTS } from '../../data/maxGlints.constants';
import { BODY_GLINT_VERTEX_LAYOUT } from '../layouts/bodyGlintVertexLayout';
import { BODY_GLINT_LAYOUT } from '../layouts/bodyGlintLayout';

/**
 * Draw `instances` as billboards, clamped to the buffer; `viewProj` is rebased into the same
 * camera-relative frame as their positions. An empty batch draws nothing.
 */
export const drawBodyGlints: DrawFn<
  BodyGlintDef,
  [instances: readonly BodyGlint[], viewProj: Float32Array, viewportPx: Vec2, pxPerRad: number]
> = (pass, glints, instances, viewProj, viewportPx, pxPerRad) => {
  const n = Math.min(instances.length, MAX_GLINTS);
  if (n === 0) return;
  const { device, pipelines, resources } = glints;

  writeUniformBuffer(device, resources.uniforms, VERTEX.structs.CameraUniforms.uniform, {
    viewProj,
    viewportPx,
    pxPerRad,
  });
  const { position, color, brightness } = resources;
  for (let i = 0; i < n; i++) {
    const glint = instances[i]!;
    position.set(glint.position, i * 3);
    color.set(glint.color, i * 3);
    brightness[i] = glint.brightness;
  }
  writeVertices(
    device,
    resources.instances,
    BODY_GLINT_VERTEX_LAYOUT[0],
    { position, color, brightness },
    n,
  );

  pass.setPipeline(pipelines.glints);
  pass.setBindGroup(0, bindGroup(device, BODY_GLINT_LAYOUT, { camera: resources.uniforms }));
  pass.setVertexBuffer(0, resources.instances);
  pass.draw(6, n);
};
