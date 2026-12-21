/**
 * Draws the octree cut's LEAF stream (real stars) into HDR at full
 * resolution; the AGGREGATE stream (flux-mip glows) draws separately at
 * low-res via `starAggregatesPass`, sharing `drawStarCut` /
 * `starCatalogVisible` so the two agree. Pick is leaf-only — an aggregate
 * stands for a subtree, no single star to name.
 */

import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { StarCatalogRuntime } from '../../@types/StarCatalogRuntime';
import { starCatalogVisible } from '../../octreeCut/render/starCatalogVisible';
import { drawStarCut } from '../../octreeCut/render/draw/drawStarCut';
import { drawStarPick } from '../../octreeCut/render/draw/drawStarPick';
import { snapshotStarPickSlots } from '../utils/snapshotStarPickSlots';

export function starCatalogPass(runtime: StarCatalogRuntime): ContentPass<'starCatalog'> {
  return defineContentPass({
    name: 'star-catalog',
    fade: 'starCatalog',

    drawRenderers: () => ({ survey: runtime.renderer }),

    pickRenderers: () => ({ pick: runtime.pickRenderer, survey: runtime.renderer }),

    enabled: (state, ctx, _view, fade) => starCatalogVisible(runtime, fade, state, ctx),

    draw(pass, view, ctx, _state, { survey }) {
      drawStarCut(pass, survey, runtime.frameCut, view, ctx, 'leaf');
    },

    drawPick(pass, view, ctx, _state, { pick, survey }) {
      const { inputs } = runtime.frameCut;
      if (inputs === null) return;
      snapshotStarPickSlots(runtime.renderer);
      drawStarPick(
        pass,
        pick,
        survey,
        view,
        inputs,
        ctx.drawPxPerRad,
        ctx.snapshot.focus,
        runtime.pickCodes.pickCodeOf('gaiaStars'),
      );
    },
  });
}
