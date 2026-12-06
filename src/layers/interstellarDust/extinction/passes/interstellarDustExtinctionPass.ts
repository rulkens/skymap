/**
 * interstellarDustExtinctionPass — the extinction march into the `extinction` row, on NEAR0. It
 * draws only while the pyramid is committed, the same slot the row's `allocateWhen` reads, so the
 * row is never released under it. τ scales with the Layer's fade, so the dimming eases in, and out
 * as the camera leaves the band; the switch going off releases the pyramid at once, with no tail.
 */

import { mat4, mat4d } from 'wgpu-matrix';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { EXTINCTION_TARGET_ID } from '../../../../data/rendering/extinctionTarget';
import { buildCubeModelMatrix } from '../../../../utils/math/buildCubeModelMatrix';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { interstellarDustRegionPlanner } from '../../volume/plan/interstellarDustRegionPlanner';
import { DUST_MARCH_STEPS_BY_TIER } from '../data/dustMarchStepsByTier';
import {
  DUST_EXTINCTION_UNIFORM_BYTES,
  packDustExtinctionUniforms,
} from '../render/packDustExtinctionUniforms';

export function interstellarDustExtinctionPass(
  runtime: InterstellarDustRuntime,
): ContentPass<'interstellarDust'> {
  // A typed handle only: the result store files a once value by planner name.
  const regions = interstellarDustRegionPlanner(runtime);
  const scratch = new Float32Array(DUST_EXTINCTION_UNIFORM_BYTES / 4);
  return {
    name: 'interstellar-dust-extinction',
    fade: 'interstellarDust',

    // Before the mask lands the march would show its unjittered step grid; a mask the loader gave
    // up on marches unjittered rather than keeping the dust off for the session.
    enabled() {
      const mask = runtime.jitterMaskSlot.state().kind;
      return runtime.volume.committed() !== null && (mask === 'ready' || mask === 'error');
    },

    draw(pass, view, ctx, state, fade) {
      const committed = runtime.volume.committed();
      if (committed === null) return;
      const volume = committed.value;
      const { height } = ctx.snapshot.renderTargets.sizeOf(EXTINCTION_TARGET_ID);
      packDustExtinctionUniforms(scratch, {
        invViewProj: narrowMat4(mat4d.inverse(view.slab.vp)),
        invModelMatrix: mat4.inverse(buildCubeModelMatrix(volume.placement)),
        cameraPosWorld: view.camPos,
        // The row spans the canvas's frustum in fewer rows, so its focal term scales with height.
        pxPerRad: ctx.drawPxPerRad * (height / ctx.canvasSize.height),
        nativePeak: volume.nativePeak,
        baseVoxelMpc: volume.placement.voxelSize,
        steps: DUST_MARCH_STEPS_BY_TIER[state.tier],
        densityScale: state.settings.interstellarDust.extinctionDensityScale * fade,
      });
      runtime.extinction.draw(pass, {
        volume,
        // PRELUDE plans the region before SCENE, so every view reads this frame's value.
        region: ctx.snapshot.plans.get(regions).draws[EDENHOFER_DUST_ENTRY.id] ?? null,
        uniforms: scratch,
        viewSlot: ctx.viewSlot,
      });
    },
  };
}
