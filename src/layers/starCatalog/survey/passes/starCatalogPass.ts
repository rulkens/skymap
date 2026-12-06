/**
 * Draws the octree cut's LEAF stream (real stars) into HDR at full
 * resolution; the AGGREGATE stream (flux-mip glows) draws separately at
 * low-res via `starAggregatesPass`, sharing `drawStarCut` /
 * `starCatalogVisible` so the two agree. Pick is leaf-only — an aggregate
 * stands for a subtree, no single star to name.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { StarCatalogRuntime } from '../../@types/StarCatalogRuntime';
import { starCatalogVisible } from '../../octreeCut/render/starCatalogVisible';
import { drawStarCut } from '../../octreeCut/render/drawStarCut';
import { drawStarPick } from '../../octreeCut/render/drawStarPick';

export function starCatalogPass(runtime: StarCatalogRuntime): ContentPass<'starCatalog'> {
  return {
    name: 'star-catalog',
    fade: 'starCatalog',

    enabled: (state, ctx, _view, fade) => starCatalogVisible(runtime, fade, state, ctx),

    draw(pass, view, ctx, state) {
      const extinction = runtime.extinction.bindGroupFor(view, state.settings.extinction.rv);
      drawStarCut(runtime.renderer, pass, view, ctx, 'leaf', extinction);
    },

    drawPick(pass, view, ctx, state) {
      const inputs = runtime.renderer.getFrameCut();
      if (inputs === null) return;
      runtime.renderer.snapshotPickSlots();
      drawStarPick(
        runtime.pickRenderer,
        pass,
        view,
        inputs,
        ctx.drawPxPerRad,
        ctx.snapshot.focus,
        runtime.extinction.bindGroupFor(view, state.settings.extinction.rv),
      );
    },
  };
}
