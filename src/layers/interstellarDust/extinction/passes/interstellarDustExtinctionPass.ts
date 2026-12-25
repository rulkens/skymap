import { mat4, mat4d } from 'wgpu-matrix';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { passDef } from '../../../../services/engine/frame/passDef';
import { EXTINCTION_TARGET_ID } from '../../../../data/rendering/extinctionTarget.constants';
import { buildCubeModelMatrix } from '../../../../utils/math/buildCubeModelMatrix';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { interstellarDustRegionPlanner } from '../../volume/plan/interstellarDustRegionPlanner';
import { DUST_MARCH_STEPS_BY_TIER } from '../data/dustMarchStepsByTier.constants';
import { DUST_SUPPORT_RADIUS_PC } from '../data/dustSupportRadiusPc.constants';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { drawDustExtinction } from '../render/draw/drawDustExtinction';

/**
 * the extinction march into the `extinction` row, on NEAR0. It
 * draws only in the extinction view with the pyramid committed, the row's `allocateWhen` gate, so
 * the row is never released under it; in a volume view the stars draw their plain variant. τ scales with the Layer's fade, so the dimming eases in, and out
 * as the camera leaves the band; the switch going off releases the pyramid at once, with no tail.
 */
export function interstellarDustExtinctionPass(
  runtime: InterstellarDustRuntime,
): ContentPass<'interstellarDust'> {
  // A typed handle only: the result store files a once value by planner name.
  const regions = interstellarDustRegionPlanner(runtime);
  return passDef({
    name: 'interstellar-dust-extinction',
    fade: 'interstellarDust',

    // The glow renderer owns the one jitter mask, which its slot fills; the march binds it.
    drawRenderers: () => ({ extinction: runtime.extinction, glow: runtime.renderer }),

    // Before the mask lands the march would show its unjittered step grid; a mask the loader gave
    // up on marches unjittered rather than keeping the dust off for the session.
    enabled({ state }) {
      const mask = runtime.jitterMaskSlot.state().kind;
      return (
        state.settings.interstellarDust.view === 'extinction' &&
        runtime.volume.committed() !== null &&
        (mask === 'ready' || mask === 'error')
      );
    },

    draw({ pass, view, ctx, state, renderers: { extinction, glow }, fade }) {
      const committed = runtime.volume.committed();
      if (committed === null) return;
      const volume = committed.value;
      const { height } = ctx.snapshot.renderTargets.sizeOf(EXTINCTION_TARGET_ID);
      drawDustExtinction(pass, extinction, glow.resources.jitterMask, {
        volume,
        // PRELUDE plans the region before SCENE, so every view reads this frame's value.
        region: ctx.snapshot.plans.get(regions).draws[EDENHOFER_DUST_ENTRY.id] ?? null,
        regionTexture: runtime.regionTextures.get(EDENHOFER_DUST_ENTRY.id) ?? null,
        viewSlot: ctx.viewSlot,
        uniforms: {
          invViewProj: narrowMat4(mat4d.inverse(view.slab.vp)),
          invModelMatrix: mat4.inverse(buildCubeModelMatrix(volume.placement)),
          cameraPosWorld: view.camPos,
          // The row spans the canvas's frustum in fewer rows, so its focal term scales with height.
          pxPerRad: ctx.drawPxPerRad * (height / ctx.canvasSize.height),
          codeTop: volume.codeTop,
          baseVoxelMpc: volume.placement.voxelSize,
          steps: DUST_MARCH_STEPS_BY_TIER[state.tier],
          densityScale: state.settings.interstellarDust.extinction.densityScale * fade,
          supportRadiusMpc: DUST_SUPPORT_RADIUS_PC / SCALE_UNITS.MPC_TO_PC,
        },
      });
    },
  });
}
