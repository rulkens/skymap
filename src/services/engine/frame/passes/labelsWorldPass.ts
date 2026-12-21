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
import { drawLabels3D } from '../../../gpu/renderers/labels3d/render/draw/drawLabels3D';
import { defineContentPass } from '../defineContentPass';

export const labelsWorldPass: ContentPass = defineContentPass({
  name: 'labels-world',

  drawRenderers: (state) => ({ label3DRenderer: state.gpu.label3DRenderer }),

  enabled(state) {
    return state.gpu.label3DRenderer !== null && state.subsystems.label3DGlyphs.count > 0;
  },

  draw(pass, view, ctx, state, { label3DRenderer }) {
    drawLabels3D(
      pass,
      label3DRenderer,
      state.subsystems.label3DGlyphs.count,
      view.vp,
      view.viewportPx,
      ctx.drawPxPerRad,
    );
  },
});
