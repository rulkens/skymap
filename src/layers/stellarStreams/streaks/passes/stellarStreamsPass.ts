/**
 * stellarStreamsPass — the streak look, additive on NEAR0 right after `local-bubble`: like the
 * shell, it lands after the Milky Way's dust multiply, so halo streams in front of the disc are
 * not darkened by it. Core hands the fade; a focus recedes every stream but its own. The haze
 * look draws at half res in `stellarStreamsHazePass`. The pick stamps static centreline ribbons
 * under the same gate: only the focused stream's while one is focused, none under another focus.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { drawStellarStreams } from '../render/draw/drawStellarStreams';
import { drawStellarStreamsRibbons } from '../render/draw/drawStellarStreamsRibbons';
import type { StellarStreamsRuntime } from '../../@types/StellarStreamsRuntime';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { stellarStreamsClockSec } from '../present/stellarStreamsClockSec';
import { stellarStreamsLookLive } from '../present/stellarStreamsLookLive';
import { stellarStreamsFocus } from '../present/stellarStreamsFocus';

export function stellarStreamsPass(runtime: StellarStreamsRuntime): ContentPass<'stellarStreams'> {
  return defineContentPass({
    name: 'stellar-streams',
    fade: 'stellarStreams',

    drawRenderers: () => ({ streams: runtime.renderer }),

    pickRenderers: () => ({ ribbons: runtime.ribbonPick }),

    enabled(state) {
      return stellarStreamsLookLive(runtime, state.settings.stellarStreams.streak);
    },

    draw(pass, view, ctx, state, { streams }, fade) {
      drawStellarStreams(
        pass,
        streams,
        'streak',
        narrowMat4(rebaseViewProj(view.slab.vp, view.camPos)),
        view.viewportPx,
        ctx.drawPxPerRad,
        view.camPos,
        stellarStreamsClockSec(ctx),
        state.settings.stellarStreams.streak,
        fade,
        stellarStreamsFocus(ctx, runtime.pickCode, runtime.meta()),
      );
    },

    // The same windowed `vp`/`viewportPx` as `draw`, so the ribbon lands under the streaks.
    drawPick(pass, view, ctx, _state, { ribbons }) {
      const meta = runtime.meta();
      if (meta === null) return;
      const { recede, focusedStream } = stellarStreamsFocus(ctx, runtime.pickCode, meta);
      // Another kind's focus recedes the streams, and what a focus recedes takes no clicks.
      if (focusedStream < 0 && recede < 1) return;
      drawStellarStreamsRibbons(
        pass,
        ribbons,
        meta,
        narrowMat4(rebaseViewProj(view.slab.vp, view.camPos)),
        view.viewportPx,
        ctx.drawPxPerRad,
        view.camPos,
        focusedStream,
        runtime.pickCode,
      );
    },
  });
}
