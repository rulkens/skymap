/** create — the sphere renderer; the Layer has no asset to wait for. */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { LightTimeRuntime } from './@types/LightTimeRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createLightTimeSpheresRenderer } from './spheres/render/lightTimeSpheresRenderer';

export async function create(deps: LayerCoreDeps): Promise<LightTimeRuntime> {
  return {
    renderer: createLightTimeSpheresRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
  };
}
