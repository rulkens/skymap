/**
 * milkyWayUpsamplePass — HDR composite of the half-res `mw-aggregate`
 * offscreen (`milkyWayAggregatePass`'s star field), dimmed by the dust's full
 * column (spec R14): the glow lies behind all the measured dust. Its step
 * samples the extinction row, so outside the extinction view it draws the
 * plain upsample. Runs immediately before
 * `milkyWayPass`'s dust pass, so dust multiplies the upsampled starlight too;
 * `enabled` is the producer's own `isMilkyWayCloudLive`, so the two can't disagree.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import { passDef } from '../../../../services/engine/frame/passDef';
import { drawUpsample } from '../../../../services/gpu/renderers/upsample/render/draw/drawUpsample';
import { drawExtinctedUpsample } from '../../../../services/gpu/renderers/upsample/render/draw/drawExtinctedUpsample';
import { extinctionInputOf } from '../../../../utils/rendering/extinctionInputOf';
import { MILKY_WAY_AGGREGATE_TARGET } from '../render/milkyWayAggregateTarget';
import { isMilkyWayCloudLive } from '../present/isMilkyWayCloudLive';
import { EXTINCTION_TARGET_ID } from '../../../../data/rendering/extinctionTarget.constants';

export function milkyWayUpsamplePass(runtime: MilkyWayRuntime): ContentPass<'milkyWayDisk'> {
  return passDef({
    name: 'milky-way-upsample',
    samples: [EXTINCTION_TARGET_ID],
    fade: 'milkyWayDisk',
    drawRenderers: () => ({
      extinctedUpsample: runtime.extinctedUpsampleRenderer,
      upsample: runtime.upsampleRenderer,
    }),
    enabled: ({ state, ctx, fade }) => isMilkyWayCloudLive(state, ctx, fade, runtime.pickCode),
    draw({ pass, ctx, state, renderers: { extinctedUpsample, upsample }, sampled }) {
      const aggregate = ctx.snapshot.renderTargets.viewOf(MILKY_WAY_AGGREGATE_TARGET.id, ctx.id);
      const extinction = extinctionInputOf(
        sampled[EXTINCTION_TARGET_ID],
        state.settings.extinction,
      );
      if (extinction === null) drawUpsample(pass, upsample, aggregate);
      else drawExtinctedUpsample(pass, extinctedUpsample, aggregate, extinction);
    },
  });
}
