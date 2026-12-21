/**
 * create — the renderers and the haze's upsample blit, then the two slots: the bin's commit
 * uploads the streaks, the meta's the pick ribbons. Each slot's fetcher checks the pair against
 * the other's committed value, so whichever lands second runs the check; core fades the streaks
 * in on the bin's commit through the asset row's `gates`.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { StellarStreamsRuntime } from './@types/StellarStreamsRuntime';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createAdditiveUpsampleRenderer } from '../../services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import { createStellarStreamsMetaSlot } from './catalog/load/stellarStreamsMetaSlot';
import { createStellarStreamsSlot } from './catalog/load/stellarStreamsSlot';
import { createStellarStreamsRenderer } from './streaks/render/stellarStreamsRenderer';
import { createStellarStreamsRibbonPickRenderer } from './streaks/render/stellarStreamsRibbonPickRenderer';

export async function create(deps: LayerCoreDeps): Promise<StellarStreamsRuntime> {
  const pickCode = deps.pickCode('stream');
  const renderer = createStellarStreamsRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const ribbonPick = createStellarStreamsRibbonPickRenderer(deps.ctx.device);
  const hazeUpsample = createAdditiveUpsampleRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const slot = createStellarStreamsSlot(renderer, () => metaSlot.current()?.length ?? null);
  const metaSlot = createStellarStreamsMetaSlot(
    ribbonPick,
    () => slot.current()?.streamCount ?? null,
  );
  return {
    renderer,
    ribbonPick,
    hazeUpsample,
    slot,
    metaSlot,
    meta: () => metaSlot.current(),
    pickCode,
  };
}
