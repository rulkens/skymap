import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { EarthScenesRuntime } from './@types/EarthScenesRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createStarPointRenderer } from '../../services/gpu/renderers/starPoints/render/starPointRenderer';

/** the Layer's own glint renderer instance and the sink its mesh slot commits to. */
export async function create(deps: LayerCoreDeps): Promise<EarthScenesRuntime> {
  return {
    glintRenderer: createStarPointRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
    meshBodies: deps.meshBodies,
  };
}
