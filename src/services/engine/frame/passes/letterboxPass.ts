/**
 * letterboxPass — the film look's letterbox bars, the LAST draw on the swap
 * target so they cover every overlay the way a real mask would. Gated off,
 * its step opens no pass at all, so the look off costs nothing.
 */

import { drawLetterbox } from '../../../gpu/renderers/letterbox/render/draw/drawLetterbox';
import { defineContentPass } from '../defineContentPass';

export const letterboxPass = defineContentPass({
  name: 'letterbox',

  drawRenderers: (state) => ({ letterbox: state.gpu.letterboxRenderer }),

  enabled(state) {
    const { enabled, letterbox } = state.settings.film;
    return state.gpu.letterboxRenderer !== null && enabled && letterbox;
  },

  draw(pass, _view, ctx, state, { letterbox }) {
    drawLetterbox(pass, letterbox, ctx.canvasSize, state.settings.film.letterboxAspect);
  },
});
