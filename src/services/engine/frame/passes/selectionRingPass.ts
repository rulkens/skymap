import { drawSelectionRing } from '../../../gpu/renderers/selectionRing/render/draw/drawSelectionRing';
import { passDef } from '../passDef';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { COSMO } from '../slabs';
import { selectionHaloOf } from '../../helpers/selectionHaloOf';
import { selectionRingRadiusPx } from '../../helpers/selectionRingRadiusPx';
import { COSMO_RING_APPARENT_SCALE } from '../../../../data/selection/selectionRingScales.constants';
import { sampledDepthOcclusion } from '../sampledDepthOcclusion';
import { overflowFade } from '../../../../utils/scene/overflowFade';
import { LABEL_STYLES } from '../../../../data/labels/labelStyles';

/**
 * per-galaxy selection halo overlay.
 *
 * Lives at the HEAD of the swap-target layers (drawn post-tone-map) so
 * labels composite OVER the ring — labels carry information that should stay
 * legible when they overlap the stroke.
 *
 * ## CPU-side ringRadiusPx
 *
 * The renderer is renderer-type-agnostic: its uniform carries a
 * pre-computed `ringRadiusPx`, not a galaxy diameter.  The per-target
 * characteristic radius (Mpc) and the world position to centre on both come
 * from `selectionHaloOf`, over the kind's `focus.ring` facts — a galaxy yields
 * its drawn radius, the Milky Way its disc radius, a structure `null` (it
 * renders its ring through the cluster marker pass).
 * This layer then defers the apparent-px math to the shared
 * `selectionRingRadiusPx` helper, passing `state.settings.galaxyCatalogs.sizePx`
 * for the minimum-radius floor.  No per-kind branch is needed here: a new
 * halo-bearing kind declares its ring, and the descriptor carries the position
 * so the layer never re-narrows the union to read coordinates.
 *
 * ## Why one writeBuffer is fine
 *
 * This layer shares `state.gpu.selectionRingRenderer` — and its
 * `queue.writeBuffer`-backed camera + selection uniforms — with the NEAR0
 * `near0SelectionRingPass`.  A frame records both into one encoder with one
 * `queue.submit`, so if both drew, both draws would read the last-written
 * uniforms (the writeBuffer/submit race).  The two layers avoid that by
 * partitioning the halos by slab: this layer is
 * `enabled()`-true only for a COSMO-slab descriptor, the sibling only for
 * NEAR0.  Nothing selected, a star, or a structure leaves this layer disabled,
 * so its 16-byte selection + 80-byte camera upload fires only on frames where
 * a COSMO ring is actually visible.  See `near0SelectionRingPass`'s header for
 * the full race argument.
 */
export const selectionRingPass: ContentPass = passDef({
  name: 'selection-ring',

  drawRenderers: (state) => ({ selectionRingRenderer: state.gpu.selectionRingRenderer }),

  enabled({ state }) {
    if (state.gpu.selectionRingRenderer === null) return false;
    const row = state.selectionRows.select;
    // A row drives THIS ring iff its kind's ring is in the COSMO slab. The slab
    // test keeps this layer and the NEAR0 sibling from both firing on the same
    // frame — they share one renderer, and only one may write its uniforms per
    // frame (see `near0SelectionRingPass`).
    const halo = selectionHaloOf(row);
    return halo !== null && halo.slab === COSMO;
  },

  draw({ pass, view, sampledDepth, ctx, state, renderers: { selectionRingRenderer } }) {
    const row = state.selectionRows.select;
    // A null descriptor is the structure arm (it renders its ring through the
    // cluster marker pass).  The descriptor carries both the radius and the
    // world position, so there's no union re-narrow and no catalog re-index.
    const halo = selectionHaloOf(row);
    if (halo === null) return;
    const { radiusMpc, worldPos } = halo;

    const dx = worldPos[0] - ctx.drawCamPos[0];
    const dy = worldPos[1] - ctx.drawCamPos[1];
    const dz = worldPos[2] - ctx.drawCamPos[2];
    const camDist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const { ringRadiusPx, apparentRadiusPx } = selectionRingRadiusPx(
      radiusMpc,
      camDist,
      ctx.drawPxPerRad,
      state.settings.galaxyCatalogs.sizePx,
      COSMO_RING_APPARENT_SCALE,
    );

    // The ring dissolves on the famous galaxy name's band, so ring, name and line go together.
    const alpha = overflowFade(
      2 * apparentRadiusPx,
      Math.min(...view.viewportPx),
      LABEL_STYLES.famousGalaxy.lift.radii,
    );
    if (alpha <= 0) return;

    drawSelectionRing(
      pass,
      selectionRingRenderer,
      view.vp,
      view.viewportPx,
      ctx.drawPxPerRad,
      { worldPos, ringRadiusPx, alpha },
      // The ring has no per-subject weight, so handing this over IS the
      // verdict: it attenuates wherever the coverage says a body covers it.
      sampledDepthOcclusion(ctx, sampledDepth),
    );
  },
});
