import type { Ready } from '../../../../../@types/rendering/Ready';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import type { ConstellationsArtifact } from '../../@types/ConstellationsArtifact';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { writeCameraPrefix } from '../../../../../services/gpu/lib/cameraUniforms';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import {
  CONSTELLATION_COLOR_F32,
  CONSTELLATION_HALFWIDTH_F32,
  CONSTELLATION_INTENSITY_F32,
} from '../../data/constellationUniforms';
import { constellationInstanceSet } from '../../utils/constellationInstanceSet';
import { writeConstellationRelativeInstances } from '../../utils/writeConstellationRelativeInstances';
import { CONSTELLATION_LAYOUT } from '../layouts/constellationLayout';

/**
 * Draw `artifact`'s figures (the slot's committed value, which `uploadConstellations` sized the
 * buffer from). `camPos` is the NEAR0-origin eye the instances are made relative to, paired with
 * the caller's f64-rebased `viewProj`; `lineColor` is the tone every figure emits.
 */
export function drawConstellations(
  pass: GPURenderPassEncoder,
  figures: Ready<ConstellationDef>,
  artifact: ConstellationsArtifact,
  viewProj: Float32Array,
  viewportPx: Vec2,
  pxPerRad: number,
  halfWidthPx: number,
  intensity: number,
  fadeOpacity: number,
  camPos: Readonly<Vec3>,
  lineColor: Readonly<Vec3>,
): void {
  const { device, pipelines, resources } = figures;
  const { instances, uniforms, uniformScratch, fade, fadeScratch, quad } = resources;
  if (!instances.current) return;

  const set = constellationInstanceSet(artifact);
  writeConstellationRelativeInstances(set, camPos);
  device.queue.writeBuffer(instances.current, 0, set.relative);

  writeCameraPrefix(uniformScratch, viewProj, viewportPx, pxPerRad);
  uniformScratch[CONSTELLATION_HALFWIDTH_F32] = halfWidthPx;
  uniformScratch[CONSTELLATION_INTENSITY_F32] = intensity;
  uniformScratch.set(lineColor, CONSTELLATION_COLOR_F32);
  device.queue.writeBuffer(uniforms, 0, uniformScratch);
  fadeScratch[0] = fadeOpacity;
  device.queue.writeBuffer(fade, 0, fadeScratch);

  pass.setPipeline(pipelines.lines);
  pass.setBindGroup(0, cachedBindGroup(device, CONSTELLATION_LAYOUT, uniforms));
  pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, fade));
  pass.setIndexBuffer(quad.index, quad.indexFormat);
  pass.setVertexBuffer(0, quad.vertex[0]!);
  pass.setVertexBuffer(1, instances.current);
  pass.drawIndexed(quad.indexCount, set.segmentCount);
}
