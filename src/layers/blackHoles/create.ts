/**
 * create — the lens renderer and the marker's glint renderer. Boot-eager,
 * deliberately: the deflection LUT build, its 2 KB texture and the pipelines
 * are a one-off cost, unlike the 50 MB `sky-cubemap` target, which is lazy
 * (`allocateWhen`).
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { BlackHolesRuntime } from './@types/BlackHolesRuntime';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createBlackHoleLensingRenderer } from './lensing/render/blackHoleLensingRenderer';
import { SGR_A_STAR_ENTRY } from './sources/sgrAStar';
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/bodyGlintRenderer';

export async function create(deps: LayerCoreDeps): Promise<BlackHolesRuntime> {
  const [lensRenderer, markerRenderer] = await Promise.all([
    createBlackHoleLensingRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
    createBodyGlintRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
  ]);
  return {
    lensRenderer,
    markerRenderer,
    pickCode: deps.pickCode(SGR_A_STAR_ENTRY.id),
  };
}
