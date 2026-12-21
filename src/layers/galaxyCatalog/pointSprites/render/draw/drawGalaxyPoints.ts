import type { Mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { GalaxyPointDef } from '../../@types/GalaxyPointDef';
import type { GalaxyPointDrawSettings } from '../../@types/GalaxyPointDrawSettings';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { GALAXY_FADE_UNIFORMS } from '../../data/galaxyFadeUniforms.constants';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { GALAXY_CATALOG_SOURCES } from '../../../sources/galaxyCatalogSources';
import { sizedBufferBinding } from '../../../../../services/gpu/resources/sizedBufferBinding';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { UNIFORM_SLOT_STRIDE } from '../../../../../services/gpu/resources/uniformSlotStride';
import { GALAXY_POINT_UNIFORM_LAYOUT } from '../../data/galaxyPointUniformLayout.constants';
import { galaxyCatalogCount } from '../../utils/galaxyCatalogCount';
import { writeGalaxyPointUniforms } from '../../utils/writeGalaxyPointUniforms';
import { GALAXY_POINT_LAYOUT } from '../layouts/galaxyPointLayout';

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
  if (resources.uploaded.cache.size === 0) return;
  const { viewSlot } = settings;
  const { uniforms } = resources;
  const offset = viewSlot * UNIFORM_SLOT_STRIDE;
  writeGalaxyPointUniforms(device, uniforms, offset, viewProj, viewportPx, settings, 0);

  pass.setPipeline(pipelines.points);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      GALAXY_POINT_LAYOUT,
      sizedBufferBinding(uniforms, GALAXY_POINT_UNIFORM_LAYOUT.size, offset),
    ),
  );
  // @group(3): the engine's shared focus group, written once per frame; bound once, not per source.
  pass.setBindGroup(3, settings.focusBindGroup);

  for (const source of GALAXY_CATALOG_SOURCES) {
    const catalog = resources.uploaded.cache.get(source);
    const vertexBuffer = catalog?.vertex.current;
    if (catalog === undefined || !vertexBuffer) continue;
    const fadeOpacity = settings.fadeOpacityOf(source);
    if (fadeOpacity === 0) continue;
    writeUniformBuffer(
      device,
      catalog.fade,
      GALAXY_FADE_UNIFORMS,
      { opacity: fadeOpacity },
      offset,
    );
    pass.setBindGroup(
      1,
      cachedBindGroup(
        device,
        FADE_UNIFORMS_LAYOUT,
        sizedBufferBinding(catalog.fade, GALAXY_FADE_UNIFORMS.size, offset),
      ),
    );
    pass.setBindGroup(2, cachedBindGroup(device, SOURCE_UNIFORMS_LAYOUT, catalog.source));
    pass.setVertexBuffer(0, vertexBuffer);
    pass.draw(3, galaxyCatalogCount(vertexBuffer));
  }
};
