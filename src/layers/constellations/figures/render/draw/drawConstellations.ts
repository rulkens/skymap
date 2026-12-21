import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import type { ConstellationsArtifact } from '../../@types/ConstellationsArtifact';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { CONSTELLATION_FADE_UNIFORMS } from '../../data/constellationFadeUniforms';
import { CONSTELLATION_UNIFORMS } from '../../data/constellationUniforms';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { constellationInstanceSet } from '../../utils/constellationInstanceSet';
import { writeConstellationRelativeInstances } from '../../utils/writeConstellationRelativeInstances';
import { CONSTELLATION_LAYOUT } from '../layouts/constellationLayout';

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
  const { instances, uniforms, uniformScratch, fade, fadeScratch, quad } = resources;
  if (!instances.current) return;

  const set = constellationInstanceSet(artifact);
  writeConstellationRelativeInstances(set, camPos);
  device.queue.writeBuffer(instances.current, 0, set.relative);

  writeUniforms(CONSTELLATION_UNIFORMS, uniformScratch, {
    cam: { viewProj, viewportPx, pxPerRad },
    halfWidthPx,
    intensity,
    lineColor,
  });
  device.queue.writeBuffer(uniforms, 0, uniformScratch);
  writeUniforms(CONSTELLATION_FADE_UNIFORMS, fadeScratch, { opacity: fadeOpacity });
  device.queue.writeBuffer(fade, 0, fadeScratch);

  pass.setPipeline(pipelines.lines);
  pass.setBindGroup(0, cachedBindGroup(device, CONSTELLATION_LAYOUT, uniforms));
  pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, fade));
  pass.setIndexBuffer(quad.index, quad.indexFormat);
  pass.setVertexBuffer(0, quad.vertex[0]!);
  pass.setVertexBuffer(1, instances.current);
  pass.drawIndexed(quad.indexCount, set.segmentCount);
};
