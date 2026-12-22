import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { SECONDS_PER_DAY } from '../../../../data/time/secondsPerDay';
import { passDef } from '../../../../services/engine/frame/passDef';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';
import { BAND_TILE_KM } from '../data/auroraBand.constants';
import { bandPreviewLinesScissor } from '../present/bandPreviewLinesScissor';
import { bandPreviewUniformValues } from '../present/bandPreviewUniformValues';
import { drawBandPreview } from '../render/draw/drawBandPreview';
import { bandMotionAt } from '../utils/bandMotionAt';
import { previewStripWidthPx } from '../utils/previewStripWidthPx';

/**
 * The Fluid debug view's strip over the finished HDR scene, after the aurora has been added:
 * full resolution, so its lines stay crisp where the march's 1/3-res target could not hold
 * them. Drawn only in that view.
 */
export function bandPreviewPass(runtime: AuroraRuntime): ContentPass<'aurora'> {
  return passDef({
    name: 'aurora-band-preview',
    fade: 'aurora',

    drawRenderers: () => ({ preview: runtime.preview }),

    enabled(state) {
      return state.settings.aurora.debugView === 'fluid' && runtime.band.current !== null;
    },

    draw(pass, view, ctx, state, { preview }) {
      const band = runtime.band.current;
      if (band === null) return;
      const { previewStage, previewFollows, previewZoom, previewPan } = state.settings.aurora;
      const frame = {
        viewportPx: view.viewportPx,
        stripWidthPx: previewStripWidthPx(view.viewportPx[0], ctx.dpr),
        pixelRatio: ctx.dpr,
        zoom: previewZoom,
        pan: previewPan,
        stage: previewStage,
        follows: previewFollows,
        swing: bandMotionAt(ctx.snapshot.simDays * SECONDS_PER_DAY, BAND_TILE_KM).swing,
        activity: runtime.bandActivity,
      };
      drawBandPreview(
        pass,
        preview,
        bandPreviewUniformValues(band, frame),
        band,
        bandPreviewLinesScissor(frame, band),
      );
    },
  });
}
