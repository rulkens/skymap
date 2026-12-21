/**
 * labelsWorldPass — draws the world-space (3D) MSDF lettering the
 * `label3DRenderer` was fed this frame, e.g. the Zone of Avoidance band's
 * curved caption. The 2D twins are the `labels-cosmo` pass / the `labels-near` pass.
 *
 * No `fade`: each producer's label already carries its own opacity.
 * `gateWorldLabelProducer` (layer/) gates each producer on its own visibility
 * entry; the ZoA caption's entry `of`-binds it to the band (see
 * `produceZoneOfAvoidanceLettering`), so caption and band cannot disagree.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';

export const labelsWorldPass: ContentPass = {
  name: 'labels-world',

  drawRenderers: (state) => ({ label3DRenderer: state.gpu.label3DRenderer }),

  enabled(state) {
    const r = state.gpu.label3DRenderer;
    return r !== null && r.glyphCount() > 0;
  },

  draw(pass, view, ctx, state) {
    state.gpu.label3DRenderer!.draw(pass, view.vp, view.viewportPx, ctx.drawPxPerRad);
  },
};
