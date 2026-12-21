import type { Mat4 } from 'wgpu-matrix';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { FilamentDef } from '../../@types/FilamentDef';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { FILAMENT_FADE_UNIFORMS } from '../../data/filamentFadeUniforms.constants';
import { FILAMENT_UNIFORMS } from '../../data/filamentUniforms.constants';
import { clampFilamentIntensity } from '../../utils/clampFilamentIntensity';
import { FLOATS_PER_SEGMENT } from '../../utils/buildSegmentInstances';
import { FILAMENT_LAYOUT } from '../layouts/filamentLayout';

/**
 * Draw the committed skeleton, or nothing while no cloud is committed. `baseTint` and `hotTint`
 * are the density-ramp endpoints the fragment mixes between by per-vertex density.
 */
export const drawFilaments: DrawFn<
  FilamentDef,
  [
    viewProj: Mat4,
    viewportPx: Vec2,
    pxPerRad: number,
    halfWidthPx: number,
    intensityScale: number,
    fadeOpacity: number,
    baseTint: Readonly<Vec3>,
    hotTint: Readonly<Vec3>,
  ]
> = (
  pass,
  skeleton,
  viewProj,
  viewportPx,
  pxPerRad,
  halfWidthPx,
  intensityScale,
  fadeOpacity,
  baseTint,
  hotTint,
) => {
  const { device, pipelines, resources } = skeleton;
  const { segments, uniforms, fade, quad } = resources;
  if (!segments.current) return;

  writeUniformBuffer(device, uniforms, FILAMENT_UNIFORMS, {
    cam: { viewProj, viewportPx, pxPerRad },
    halfWidthPx,
    // Clamped here, at the point of use: a negative value would drive a negative additive alpha
    // (undefined). The store holds raw intent.
    intensityScale: clampFilamentIntensity(intensityScale),
    baseTint,
    hotTint,
  });
  writeUniformBuffer(device, fade, FILAMENT_FADE_UNIFORMS, { opacity: fadeOpacity });

  pass.setPipeline(pipelines.ridges);
  pass.setBindGroup(0, cachedBindGroup(device, FILAMENT_LAYOUT, uniforms));
  pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, fade));
  pass.setIndexBuffer(quad.index, quad.indexFormat);
  pass.setVertexBuffer(0, quad.vertex[0]!);
  pass.setVertexBuffer(1, segments.current);
  pass.drawIndexed(quad.indexCount, segments.current.size / (FLOATS_PER_SEGMENT * 4));
};
