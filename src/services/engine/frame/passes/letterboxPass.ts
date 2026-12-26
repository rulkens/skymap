import { drawLetterbox } from '../../../gpu/renderers/letterbox/render/draw/drawLetterbox';
import { passDef } from '../passDef';

/**
 * the film look's letterbox bars, the LAST draw on the swap
 * target so they cover every overlay the way a real mask would. Gated off,
 * its step opens no pass at all, so the look off costs nothing.
 */
export const letterboxPass = passDef({
  name: 'letterbox',

  drawRenderers: (state) => ({ letterbox: state.gpu.letterboxRenderer }),

  enabled({ state }) {
    const { enabled, letterbox } = state.settings.film;
    return state.gpu.letterboxRenderer !== null && enabled && letterbox;
  },

  draw({ pass, ctx, state, renderers: { letterbox } }) {
    drawLetterbox(pass, letterbox, ctx.canvasSize, state.settings.film.letterboxAspect);
  },
});
