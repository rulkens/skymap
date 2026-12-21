/** bandPreviewPass — the Fluid debug view's strip over the finished HDR scene, after the aurora
 *  has been added: full resolution, so its lines stay crisp where the march's 1/3-res target
 *  could not hold them. Drawn only in that view. */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { SECONDS_PER_DAY } from '../../../../data/time/secondsPerDay';
import { BAND_CELL_KM, BAND_WIDTH_CELLS } from '../data/auroraBand.constants';
import { bandMotionAt } from '../utils/bandMotionAt';
import { previewStripWidthPx } from '../utils/previewStripWidthPx';

export function bandPreviewPass(runtime: AuroraRuntime): ContentPass<'aurora'> {
  return {
    name: 'aurora-band-preview',
    fade: 'aurora',

    enabled(state) {
      return state.settings.aurora.debugView === 'fluid' && runtime.bandSlot.committed() !== null;
    },

    draw(pass, view, ctx, state) {
      const { previewStage, previewFollows, previewZoom, previewPan } = state.settings.aurora;
      runtime.preview.draw(pass, {
        viewportPx: view.viewportPx,
        stripWidthPx: previewStripWidthPx(view.viewportPx[0], ctx.dpr),
        pixelRatio: ctx.dpr,
        zoom: previewZoom,
        pan: previewPan,
        stage: previewStage,
        follows: previewFollows,
        swing: bandMotionAt(ctx.snapshot.simDays * SECONDS_PER_DAY, BAND_WIDTH_CELLS * BAND_CELL_KM)
          .swing,
        activity: runtime.bandActivity,
      });
    },
  };
}
