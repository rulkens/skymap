/**
 * skyCubemapBlitPass — the baked solar-system sky under a probe face, so the
 * host is stamped over stars rather than black. Capture-only (no render line
 * rosters it). Gated on the sky row's band at the FACE's eye: the band is what
 * allocates the row, so outside it the probe captures no sky rather than
 * sampling a released texture.
 */

import { drawCubeFaceBlit } from '../../../gpu/renderers/cubeFaceBlit/render/draw/drawCubeFaceBlit';
import { defineContentPass } from '../defineContentPass';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../compositions/appCubemapCaptures';
import { skyCaptureBandAlpha } from '../skyCaptureBandAlpha';

export const skyCubemapBlitPass = defineContentPass({
  name: 'sky-cubemap-blit',

  drawRenderers: (state) => ({ blit: state.gpu.cubeFaceBlitRenderer }),

  enabled(state, ctx) {
    if (state.gpu.cubeFaceBlitRenderer === null) return false;
    return skyCaptureBandAlpha('solarSystem', state, ctx) > 0;
  },

  draw(pass, _view, ctx, _state, { blit }) {
    // A face view always carries `deriveView`'s turned basis; optional on the type.
    const basis = ctx.cam.poseBasis;
    if (basis === undefined) {
      throw new Error('skyCubemapBlitPass: the face context carries no poseBasis');
    }
    drawCubeFaceBlit(
      pass,
      blit,
      basis,
      ctx.snapshot.renderTargets.cubeViewOf(APP_CUBEMAP_CAPTURE_REGISTRY.solarSystem.target),
    );
  },
});
