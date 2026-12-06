/**
 * milkyWayUpsamplePass — HDR composite of the half-res `mw-aggregate`
 * offscreen (`milkyWayAggregatePass`'s star field), dimmed by the dust's full
 * column (spec R14): the glow lies behind all the measured dust. Its step
 * samples the extinction row, so outside the extinction view it binds the
 * τ = 0 placeholder and the blit is the plain one. Runs immediately before
 * `milkyWayPass`'s dust pass, so dust multiplies the upsampled starlight too;
 * `enabled` is the producer's own `isMilkyWayCloudLive`, so the two can't disagree.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import { MILKY_WAY_AGGREGATE_TARGET } from '../render/milkyWayAggregateTarget';
import { isMilkyWayCloudLive } from '../present/isMilkyWayCloudLive';

export function milkyWayUpsamplePass(runtime: MilkyWayRuntime): ContentPass<'milkyWayDisk'> {
  return {
    name: 'milky-way-upsample',
    fade: 'milkyWayDisk',
    enabled: (state, ctx, _view, fade) => isMilkyWayCloudLive(state, ctx, fade, runtime.pickCode),
    draw(pass, view, ctx, state) {
      runtime.extinctedUpsample.draw(
        pass,
        ctx.snapshot.renderTargets.viewOf(MILKY_WAY_AGGREGATE_TARGET.id, ctx.id),
        runtime.extinction.bindGroupFor(view, state.settings.extinction.rv),
      );
    },
  };
}
