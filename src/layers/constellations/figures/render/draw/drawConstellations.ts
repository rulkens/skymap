import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import type { ConstellationsArtifact } from '../../@types/ConstellationsArtifact';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { CONSTELLATION_FADE_UNIFORMS } from '../uniforms/constellationFadeUniforms';
import { CONSTELLATION_UNIFORMS } from '../uniforms/constellationUniforms';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { constellationInstanceSet } from '../../utils/constellationInstanceSet';
import { writeConstellationRelativeInstances } from '../../utils/writeConstellationRelativeInstances';
import { CONSTELLATION_LAYOUT } from '../layouts/constellationLayout';
import { CONSTELLATION_VERTEX_LAYOUT } from '../layouts/constellationVertexLayout';

/**
 * Draw `artifact`'s figures (the slot's committed value, which `uploadConstellations` sized the
 * buffer from). `camPos` is the NEAR0-origin eye the instances are made relative to, paired with
 * the caller's f64-rebased `viewProj`; `lineColor` is the tone every figure emits.
 */
export const drawConstellations: DrawFn<
  ConstellationDef,
  [
    artifact: ConstellationsArtifact,
    viewProj: Float32Array,
    viewportPx: Vec2,
    pxPerRad: number,
    halfWidthPx: number,
    intensity: number,
    fadeOpacity: number,
    camPos: Readonly<Vec3>,
    lineColor: Readonly<Vec3>,
  ]
> = (
  pass,
  figures,
  artifact,
  viewProj,
  viewportPx,
  pxPerRad,
  halfWidthPx,
  intensity,
  fadeOpacity,
  camPos,
  lineColor,
) => {
  const { device, pipelines, resources } = figures;
  const { instances, uniforms, fade, quad } = resources;
  if (!instances.current) return;

  const set = constellationInstanceSet(artifact);
  writeConstellationRelativeInstances(set, camPos);
  writeVertices(
    device,
    instances.current,
    CONSTELLATION_VERTEX_LAYOUT[1],
    {
      aWorld: set.relativeA,
      aAppMag: set.aAppMag,
      bWorld: set.relativeB,
      bAppMag: set.bAppMag,
    },
    set.segmentCount,
  );

  writeUniformBuffer(device, uniforms, CONSTELLATION_UNIFORMS, {
    cam: { viewProj, viewportPx, pxPerRad },
    halfWidthPx,
    intensity,
    lineColor,
  });
  writeUniformBuffer(device, fade, CONSTELLATION_FADE_UNIFORMS, { opacity: fadeOpacity });

  pass.setPipeline(pipelines.lines);
  pass.setBindGroup(0, bindGroup(device, CONSTELLATION_LAYOUT, { uniforms }));
  pass.setBindGroup(1, bindGroup(device, FADE_UNIFORMS_LAYOUT, { fade }));
  pass.setIndexBuffer(quad.index, quad.indexFormat);
  pass.setVertexBuffer(0, quad.positions);
  pass.setVertexBuffer(1, instances.current);
  pass.drawIndexed(quad.indexCount, set.segmentCount);
};
