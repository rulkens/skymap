import type { Mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { GalaxyPointDef } from '../../@types/GalaxyPointDef';
import type { GalaxyPointDrawSettings } from '../../@types/GalaxyPointDrawSettings';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { GALAXY_CATALOG_SOURCES } from '../../../sources/galaxyCatalogSources';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { writeGalaxyPointUniforms } from '../../utils/writeGalaxyPointUniforms';
import { GALAXY_POINT_LAYOUT } from '../layouts/galaxyPointLayout';

// 16 bytes (opacity + pad) per fade write; the pad stays zero. Written and uploaded inside one call.
const FADE_SCRATCH = new Float32Array(4);

/**
 * The per-frame uniforms into this call's own view slot, then one instanced draw per visible
 * catalog, in `GALAXY_CATALOG_SOURCES` order so back-to-front blending is stable. A source at
 * exactly 0 opacity is skipped (every instance would rasterise at alpha 0 into an additive
 * target: pure cost); a fade reaches 0 continuously, so no pop. No-op with nothing loaded.
 */
export const drawGalaxyPoints: DrawFn<
  GalaxyPointDef,
  [viewProj: Mat4, viewportPx: Vec2, settings: GalaxyPointDrawSettings]
> = (pass, points, viewProj, viewportPx, settings) => {
  const { device, pipelines, resources } = points;
  if (resources.uploaded.size === 0) return;
  const { viewSlot } = settings;
  const uniforms = resources.uniforms[viewSlot]!;
  writeGalaxyPointUniforms(device, uniforms, resources.scratch, viewProj, viewportPx, settings, 0);

  pass.setPipeline(pipelines.points);
  pass.setBindGroup(0, cachedBindGroup(device, GALAXY_POINT_LAYOUT, uniforms));
  // @group(3): the engine's shared focus group, written once per frame; bound once, not per source.
  pass.setBindGroup(3, settings.focusBindGroup);

  for (const source of GALAXY_CATALOG_SOURCES) {
    const catalog = resources.uploaded.get(source);
    if (catalog === undefined) continue;
    const fadeOpacity = settings.fadeOpacityOf(source);
    if (fadeOpacity === 0) continue;
    FADE_SCRATCH[0] = fadeOpacity;
    const fade = catalog.fade[viewSlot]!;
    device.queue.writeBuffer(fade, 0, FADE_SCRATCH);
    pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, fade));
    pass.setBindGroup(2, cachedBindGroup(device, SOURCE_UNIFORMS_LAYOUT, catalog.sourceBuffer));
    pass.setVertexBuffer(0, catalog.vertexBuffer);
    pass.draw(3, catalog.count);
  }
};
