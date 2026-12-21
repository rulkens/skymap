/**
 * localBubblePass — the additive Fresnel shell over the baked cavity mesh,
 * drawn on NEAR0 immediately after `milky-way` (`FRAME_ORDER`'s own comment
 * carries why). Core hands the toggle fade with the clip folded in; the draw
 * composes the shell's focus emphasis on it (the shell is never a focus).
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { drawLocalBubble } from '../render/draw/drawLocalBubble';
import type { LocalBubbleRuntime } from '../../@types/LocalBubbleRuntime';
import { clampLocalBubbleIntensity } from '../utils/clampLocalBubbleIntensity';
import { visibilityEntryOf } from '../../../../utils/visibility/visibilityEntryOf';
import { emphasisOf } from '../../../../services/engine/presentation/emphasisOf';
import { localBubbleVisibility } from '../../visibility';

export function localBubblePass(runtime: LocalBubbleRuntime): ContentPass<'localBubble'> {
  const entry = visibilityEntryOf(localBubbleVisibility, 'localBubble');
  return defineContentPass({
    name: 'local-bubble',
    fade: 'localBubble',

    drawRenderers: () => ({ bubble: runtime.renderer }),

    enabled(state) {
      return (
        runtime.slot.current() !== null &&
        clampLocalBubbleIntensity(state.settings.localBubble.intensity) > 0
      );
    },

    draw(pass, view, ctx, state, { bubble }, fade) {
      const mesh = runtime.slot.current();
      if (mesh === null) return;
      const opacity =
        fade *
        emphasisOf(entry, ctx.snapshot) *
        clampLocalBubbleIntensity(state.settings.localBubble.intensity);
      drawLocalBubble(pass, bubble, mesh, view.vp, view.camPos, opacity);
    },
  });
}
