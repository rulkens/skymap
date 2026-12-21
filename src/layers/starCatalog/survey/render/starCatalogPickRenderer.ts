/**
 * starCatalogPickRenderer — the r32uint pick twin of `starCatalogRenderer`. It draws the frame
 * cut's LEAF list (an aggregate has no single star to name); records and lists are the visual
 * renderer's, so it owns only the pipeline and its `StarUniforms` (`pickPass = 1`).
 * Depth-tested in the NEAR0 slab's convention.
 */

import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import STAR_VERTEX from '../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import type { StarCatalogPickRenderer } from '../@types/StarCatalogPickRenderer';
import type { StarCatalogPickRendererOptions } from '../@types/StarCatalogPickRendererOptions';
import { starCatalogPickPipeline } from './pipelines/starCatalogPickPipeline';

export function createStarCatalogPickRenderer(
  device: GPUDevice,
  options: StarCatalogPickRendererOptions,
): StarCatalogPickRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'starCatalogPickRenderer',
      pipelines: { pick: starCatalogPickPipeline(options) },
      resources: {
        uniforms: uniformBuffer(
          'star-catalog-pick-uniform',
          STAR_VERTEX.structs.StarUniforms.uniform.size,
        ),
      },
    }),
  );
}
