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
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/render/bodyGlintRenderer';

export async function create(deps: LayerCoreDeps): Promise<BlackHolesRuntime> {
  return {
    lensRenderer: createBlackHoleLensingRenderer(deps.ctx.device, {
      targetFormat: HDR_TARGET_FORMAT,
    }),
    markerRenderer: createBodyGlintRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
    pickCode: deps.pickCode(SGR_A_STAR_ENTRY.id),
  };
}
