/**
 * milkyWayPass — the Milky Way cloud's DUST pass, plus its pick aspect, at
 * the galactic centre (`MILKY_WAY_CENTER_WORLD`).
 *
 * Dust stays here, full-res in HDR — its per-channel transmittance has to
 * land on the real cosmological accumulation; the ADDITIVE star pass lives in
 * `milkyWayAggregatePass` (see that layer's header). `enabled` is the
 * `cloud` part over `isMilkyWayCloudLive`, the rule the aggregate
 * producer and its upsample consumer share.
 *
 * Slab is NEAR0, not COSMO: COSMO's near plane (10 kpc) would slice the
 * disc's ~9.5 kpc near edge mid-crossfade with the approach fade. NEAR0's
 * adaptive far plane can pull inside the disc's far edge on a deep descent,
 * so both vertex stages clamp clip-z just inside it (safe — both passes are
 * depthless).
 *
 * Drawn FIRST in the (hdr, NEAR0) group, after the whole (hdr, COSMO) group
 * and after `milkyWayUpsamplePass`: dust must darken the cosmological
 * accumulation and the cloud's own upsampled starlight, but not the
 * near-field starfield between the camera and the dust.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { drawMilkyWayPick } from '../../picking/render/draw/drawMilkyWayPick';
import { drawMilkyWayCloudDust } from '../render/draw/drawMilkyWayCloudDust';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import { deriveMilkyWayCloudAlpha } from '../present/deriveMilkyWayCloudAlpha';
import { milkyWayCamPosModel } from '../render/milkyWayCamPosModel';
import { milkyWayModelCached } from '../render/milkyWayModelCached';
import { isPickableUnderFocus } from '../../../../utils/structure/isPickableUnderFocus';
import { MILKY_WAY_CENTER_WORLD } from '../../../../data/milkyWay/galacticCenter';
import { selectMilkyWayParts } from '../../state/milkyWay/selectors';
import { isMilkyWayCloudLive } from '../present/isMilkyWayCloudLive';

/**
 * Camera origin distance (Mpc) below which the impostor stops taking clicks —
 * the camera is inside the galaxy and its hit target has swallowed the view.
 *
 * The pick billboard is ONE disc sized from `MILKY_WAY_RADIUS_MPC` (17.5 kpc),
 * so its screen radius grows as the camera closes: by ~27 kpc it already spans
 * more than the viewport height and every click that isn't a star lands on the
 * Milky Way. Worse, the impostor is on NEAR0 and the cross-slab fold
 * (`frontmostPick`) is SLAB-ordered, not depth-ordered — so a NEAR0 hit beats
 * every COSMO galaxy and structure marker outright, and the backdrop's
 * "ultimate fallback" depth band (`lib/pickDepthBands.wesl`) only ranks it
 * within its own slab. Inside this distance the impostor is scenery you are
 * flying through, not a target, so pick reverts to the content in front of it.
 *
 * Eye-tuned by the user, not derived: this is where the disc's click target
 * stopped being useful in practice.
 */
const MILKY_WAY_PICK_MIN_DISTANCE_MPC = 0.0271;

export function milkyWayPass(runtime: MilkyWayRuntime): ContentPass<'milkyWayDisk'> {
  return defineContentPass({
    name: 'milky-way',
    fade: 'milkyWayDisk',

    enabled: (state, ctx, _view, fade) =>
      selectMilkyWayParts(state.settings.milkyWay).cloud &&
      isMilkyWayCloudLive(state, ctx, fade, runtime.pickCode),

    drawRenderers: () => ({ cloud: runtime.cloudRenderer }),
    pickRenderers: () => ({ pick: runtime.pickRenderer }),

    // Composed over the alpha, NOT over `enabled`: the impostor picks in every
    // renderer mode, so the disc stays clickable when the dust is off. It is
    // narrower than the alpha; see `MILKY_WAY_PICK_MIN_DISTANCE_MPC` above.
    pickEnabled(_state, ctx, view, fade) {
      if (deriveMilkyWayCloudAlpha(ctx, fade, runtime.pickCode) === null) return false;
      if (!isPickableUnderFocus(MILKY_WAY_CENTER_WORLD, ctx.snapshot.focus)) return false;
      const camDistMpc = Math.hypot(ctx.drawCamPos[0], ctx.drawCamPos[1], ctx.drawCamPos[2]);
      return camDistMpc >= MILKY_WAY_PICK_MIN_DISTANCE_MPC;
    },

    draw(pass, view, ctx, state, { cloud }, fade) {
      const fadeAlpha = deriveMilkyWayCloudAlpha(ctx, fade, runtime.pickCode);
      if (fadeAlpha === null || runtime.cloud.buffers === null) return;

      drawMilkyWayCloudDust(pass, cloud, {
        vp: view.vp,
        // Full-res into HDR — canvas viewport is the target viewport.
        viewportPx: view.viewportPx,
        pxPerRad: ctx.drawPxPerRad,
        // The eye, not a view plane: every sprite builds its own basis from it,
        // so a dust blob reads the same from every view of one rig.
        camPosModel: milkyWayCamPosModel(ctx.drawCamPos),
        model: milkyWayModelCached(),
        fadeAlpha,
        // The live look knobs, same as the aggregate row. The dust pass reads
        // only the model scale and fade out of the shared uniform struct, but it
        // packs the whole struct, so the values still have to be present.
        tuning: state.settings.milkyWay.cloud,
        buffers: runtime.cloud.buffers,
      });
    },

    // Pick aspect — stamps the single invisible pick billboard at the
    // galactic centre; self-binds its @group(0) pick camera like every other
    // pickable row. Visibility isn't re-checked here — `pickEnabled` above
    // already gates the pick program's call into this row.
    drawPick(pass, view, ctx, _state, { pick }) {
      drawMilkyWayPick(pass, pick, {
        viewProj: view.vp,
        viewportPx: view.viewportPx,
        camPosWorld: view.camPos,
        pxPerRad: ctx.drawPxPerRad,
        pickCode: runtime.pickCode,
      });
    },
  });
}
