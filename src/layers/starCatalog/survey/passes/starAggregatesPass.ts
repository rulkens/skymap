import { passDef } from '../../../../services/engine/frame/passDef';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { StarCatalogRuntime } from '../../@types/StarCatalogRuntime';
import { starCatalogVisible } from '../../octreeCut/render/starCatalogVisible';
import { extinctionBindGroup } from '../../../../services/gpu/renderers/extinction/utils/extinctionBindGroup';
import { drawStarCut } from '../../octreeCut/render/draw/drawStarCut';
import { EXTINCTION_TARGET_ID } from '../../../../data/rendering/extinctionTarget.constants';

/**
 * the survey star AGGREGATE stream, drawn LINEAR into the
 * low-res `star-aggregates` offscreen. Interior flux-mip glows fill their box
 * footprint, so at kpc zoom they deposit many screens of additive overdraw; the
 * quarter-res target cuts that sixteenfold. `star-upsample` composites it back with the
 * knee on the SUMMED field; the leaf stream stays full-res (`starCatalogPass`).
 * `enabled` shares `starCatalogVisible` with that upsample: the offscreen is
 * cleared on first touch, so a skipped draw beside a running upsample would
 * composite last frame's aggregates.
 */
export function starAggregatesPass(runtime: StarCatalogRuntime): ContentPass<'starCatalog'> {
  return passDef({
    name: 'star-aggregates',
    samples: [EXTINCTION_TARGET_ID],
    fade: 'starCatalog',

    drawRenderers: () => ({ survey: runtime.renderer, extinction: runtime.extinction }),

    enabled: ({ ctx, state, fade }) => starCatalogVisible(runtime, fade, state, ctx),

    draw({ pass, view, ctx, state, renderers: { survey, extinction }, sampled }) {
      // The DESTINATION target's size, not the canvas: STAR_GLOW_MIN_PX floors the
      // radius in pixels OF THE TARGET RASTERISED, so the canvas size would put the
      // floor sub-texel here (dropout and flicker). A capture face's synthetic ctx
      // already carries its own size. The view is COPIED: one `SlabView` is shared
      // by every pass in the render step.
      const { width: vw, height: vh } =
        ctx.viewKind === 'capture'
          ? ctx.canvasSize
          : ctx.snapshot.renderTargets.sizeOf('star-aggregates');

      drawStarCut(
        pass,
        survey,
        runtime.surveys,
        runtime.frameCut,
        { ...view, viewportPx: [vw, vh] },
        ctx,
        'aggregate',
        extinctionBindGroup(extinction, sampled[EXTINCTION_TARGET_ID], state.settings.extinction),
      );
    },
  });
}
