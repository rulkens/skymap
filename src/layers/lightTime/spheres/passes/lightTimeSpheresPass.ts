/**
 * lightTimeSpheresPass — the Earth-centred light-time spheres, additive on
 * NEAR0. `enabled` and `draw` read the same `deriveLightTimeLiveness`.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { LightTimeRuntime } from '../../@types/LightTimeRuntime';
import { deriveLightTimeLiveness } from '../present/deriveLightTimeLiveness';

export function lightTimeSpheresPass(runtime: LightTimeRuntime): ContentPass<'lightTime'> {
  return {
    name: 'light-time-spheres',
    fade: 'lightTime',

    drawRenderers: () => ({ renderer: runtime.renderer }),

    enabled: (_state, ctx, _view, fade) => deriveLightTimeLiveness(ctx, fade) !== null,

    // `ctx.cam`, not `view.vp`: the renderer builds its own view rays from the
    // camera basis and `ctx.frustum` rather than transforming vertices.
    draw(pass, _view, ctx, _state, _renderers, fade) {
      const liveness = deriveLightTimeLiveness(ctx, fade);
      if (liveness === null) return;
      runtime.renderer.draw(pass, ctx.cam, ctx.drawCamPos, ctx.frustum, liveness);
    },
  };
}
