/**
 * milkyWayAggregatePass — the Milky Way cloud's ADDITIVE star pass, drawn
 * into the reduced-resolution `mw-aggregate` offscreen (full rationale in
 * `milkyWayAggregateTarget.ts`). The DUST pass stays in `milkyWayPass`,
 * full-res in HDR, since its multiplicative transmittance has to land on the
 * real cosmological accumulation.
 *
 * Viewport is the DOWNSCALED size, not the canvas — `stars.wesl` clamps each
 * sprite in pixels OF THE TARGET BEING RENDERED (see `milkyWayAggregateTarget.ts`).
 * Slab is NEAR0, not COSMO — see `milkyWayPass`'s header for the full note.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { drawMilkyWayCloudStars } from '../render/draw/drawMilkyWayCloudStars';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import { deriveMilkyWayCloudAlpha } from '../present/deriveMilkyWayCloudAlpha';
import { milkyWayCamPosModel } from '../render/milkyWayCamPosModel';
import { milkyWayModelCached } from '../render/milkyWayModelCached';
import { isMilkyWayCloudLive } from '../present/isMilkyWayCloudLive';

export function milkyWayAggregatePass(runtime: MilkyWayRuntime): ContentPass<'milkyWayDisk'> {
  return defineContentPass({
    name: 'milky-way-aggregate',
    fade: 'milkyWayDisk',

    // The cloud part also gates `mw-aggregate`'s allocation, so this pass and
    // the upsample never read a released row.
    enabled: (state, ctx, _view, fade) => isMilkyWayCloudLive(state, ctx, fade, runtime.pickCode),

    drawRenderers: () => ({ cloud: runtime.cloudRenderer }),

    draw(pass, view, ctx, state, { cloud }, fade) {
      const fadeAlpha = deriveMilkyWayCloudAlpha(ctx, fade, runtime.pickCode);
      if (fadeAlpha === null || runtime.cloud.buffers === null) return;

      // Load-bearing size, not cosmetic — see the module header.
      const { width: vw, height: vh } = ctx.snapshot.renderTargets.sizeOf('mw-aggregate');

      drawMilkyWayCloudStars(pass, cloud, {
        vp: view.vp,
        viewportPx: [vw, vh],
        // A target spanning the same frustum in fewer rows scales the focal
        // term with its height (as `drawStarCut` does for its half-res row).
        pxPerRad: ctx.drawPxPerRad * (vh / ctx.canvasSize.height),
        // The eye, not a view plane — see `milkyWayPass`.
        camPosModel: milkyWayCamPosModel(ctx.drawCamPos),
        model: milkyWayModelCached(),
        fadeAlpha,
        // The live look knobs, the settings' `cloud` group as is. Read here
        // rather than in the renderer so a DebugPanel slider drag lands on the
        // next frame with no imperative setter in between.
        tuning: state.settings.milkyWay.cloud,
        buffers: runtime.cloud.buffers,
      });
    },
  });
}
