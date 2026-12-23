import { passDef } from '../../../../services/engine/frame/passDef';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { StarCatalogRuntime } from '../../@types/StarCatalogRuntime';
import { starCatalogVisible } from '../../octreeCut/render/starCatalogVisible';
import { extinctionBindGroup } from '../../../../services/gpu/renderers/extinction/utils/extinctionBindGroup';
import { drawStarCut } from '../../octreeCut/render/draw/drawStarCut';
import { drawStarPick } from '../../octreeCut/render/draw/drawStarPick';
import { snapshotStarPickSlots } from '../utils/snapshotStarPickSlots';
import { EXTINCTION_TARGET_ID } from '../../../../data/rendering/extinctionTarget.constants';

/**
 * Draws the octree cut's LEAF stream (real stars) into HDR at full
 * resolution; the AGGREGATE stream (flux-mip glows) draws separately at
 * low-res via `starAggregatesPass`, sharing `drawStarCut` /
 * `starCatalogVisible` so the two agree. Pick is leaf-only — an aggregate
 * stands for a subtree, no single star to name.
 */
export function starCatalogPass(runtime: StarCatalogRuntime): ContentPass<'starCatalog'> {
  return passDef({
    name: 'star-catalog',
    samples: [EXTINCTION_TARGET_ID],
    fade: 'starCatalog',

    drawRenderers: () => ({ survey: runtime.renderer, extinction: runtime.extinction }),

    pickRenderers: () => ({
      pick: runtime.pickRenderer,
      survey: runtime.renderer,
      extinction: runtime.extinction,
    }),

    enabled: ({ ctx, state, fade }) => starCatalogVisible(runtime, fade, state, ctx),

    draw({ pass, view, ctx, state, renderers: { survey, extinction }, sampled }) {
      drawStarCut(
        pass,
        survey,
        runtime.surveys,
        runtime.frameCut,
        view,
        ctx,
        'leaf',
        extinctionBindGroup(extinction, sampled[EXTINCTION_TARGET_ID], state.settings.extinction),
      );
    },

    // The pick reads no extinction row: stars pick undimmed, through the placeholder.
    drawPick({ pass, view, ctx, state, renderers: { pick, survey, extinction } }) {
      const { inputs } = runtime.frameCut;
      if (inputs === null) return;
      snapshotStarPickSlots(runtime.surveys);
      drawStarPick(
        pass,
        pick,
        survey,
        runtime.surveys,
        view,
        inputs,
        ctx.drawPxPerRad,
        ctx.snapshot.focus,
        runtime.pickCodes.pickCodeOf('gaiaStars'),
        extinctionBindGroup(extinction, null, state.settings.extinction),
      );
    },
  });
}
