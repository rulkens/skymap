/**
 * zoneOfAvoidancePass — the producer half of the ZoA guide band: ray-marches
 * the shell into the reduced-res `zoa` offscreen, which
 * `zoneOfAvoidanceUpsamplePass` composites into HDR. Both read the handed value, so
 * producer and consumer can't disagree. Under a focus the band recedes like the other guides
 * and takes no pick: a sky band has no position for the focus sphere to test.
 */

import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { ZoneOfAvoidanceRuntime } from '../../@types/ZoneOfAvoidanceRuntime';
import { drawZoneOfAvoidance } from '../render/draw/drawZoneOfAvoidance';
import { drawZoneOfAvoidancePick } from '../render/draw/drawZoneOfAvoidancePick';
import { ZONE_OF_AVOIDANCE_SHELL } from '../data/zoneOfAvoidanceShell';
import { visibilityEntryOf } from '../../../../utils/visibility/visibilityEntryOf';
import { emphasisOf } from '../../../../services/engine/presentation/emphasisOf';
import { zoneOfAvoidanceVisibility } from '../../visibility';

export function zoneOfAvoidancePass(
  runtime: ZoneOfAvoidanceRuntime,
): ContentPass<'zoneOfAvoidance'> {
  const entry = visibilityEntryOf(zoneOfAvoidanceVisibility, 'zoneOfAvoidance');
  return defineContentPass({
    name: 'zone-of-avoidance',
    fade: 'zoneOfAvoidance',
    drawRenderers: () => ({ band: runtime.renderer }),
    pickRenderers: () => ({ band: runtime.renderer }),
    enabled: () => true,
    pickEnabled: (_state, ctx) => ctx.snapshot.focusBlend === 0,

    // `view` unused: the 'zoa' target is a downsample of the canvas, so its
    // rays are the canvas frustum's (`ctx.frustum`), not the SlabView's vp.
    draw(pass, _view, ctx, state, { band }, fade) {
      drawZoneOfAvoidance(
        pass,
        band,
        ctx.cam,
        ctx.frustum,
        state.settings.zoneOfAvoidance,
        ZONE_OF_AVOIDANCE_SHELL,
        fade * emphasisOf(entry, ctx.snapshot),
      );
    },

    // The pick rays are the canvas frustum's too, and the pick target covers
    // `view.window` of that canvas.
    drawPick(pass, view, ctx, state, { band }, fade) {
      drawZoneOfAvoidancePick(
        pass,
        band,
        ctx.cam,
        ctx.frustum,
        [ctx.canvasSize.width, ctx.canvasSize.height],
        view.window,
        state.settings.zoneOfAvoidance,
        ZONE_OF_AVOIDANCE_SHELL,
        fade,
        runtime.pickCode,
      );
    },
  });
}
