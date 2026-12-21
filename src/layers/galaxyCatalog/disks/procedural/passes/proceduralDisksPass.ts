/**
 * proceduralDisksPass — LOD-1 procedural disk impostors. Reads
 * `settings.thumbnails.enabled` as the master gate, then the instances the
 * shared `diskPlannerWalk` left on the planner earlier this frame (the Layer's
 * `frame` hook runs before any pass opens), and issues one draw call. Planning
 * and drawing stay split so each pass can open its own timed encoder.
 */

import type { ContentPass } from '../../../../../@types/engine/frame/ContentPass';
import type { FrameView } from '../../../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../@types/engine/frame/SlabView';
import { defineContentPass } from '../../../../../services/engine/frame/defineContentPass';
import type { GalaxyCatalogRuntime } from '../../../@types/GalaxyCatalogRuntime';
import type { ProceduralDiskFrame } from '../@types/ProceduralDiskFrame';
import { drawProceduralDiskPick } from '../render/draw/drawProceduralDiskPick';
import { drawProceduralDisks } from '../render/draw/drawProceduralDisks';

export function proceduralDisksPass(runtime: GalaxyCatalogRuntime): ContentPass {
  const frameOf = (view: SlabView, ctx: FrameView): ProceduralDiskFrame => ({
    viewProj: view.vp,
    viewportPx: view.viewportPx,
    camPosWorld: view.camPos,
    pxPerRad: ctx.drawPxPerRad,
    focusBindGroup: runtime.focusBindGroup,
    pickCodeOf: runtime.pickCodes.pickCodeOf,
  });

  return defineContentPass({
    name: 'procedural-disks',

    drawRenderers: () => ({ disks: runtime.proceduralDiskRenderer }),

    pickRenderers: () => ({ pick: runtime.proceduralDiskPickRenderer }),

    enabled(state) {
      if (!state.settings.thumbnails.enabled) return false;
      return runtime.proceduralDisks.lastOutput.instances.length > 0;
    },

    draw(pass, view, ctx, _state, { disks }) {
      drawProceduralDisks(
        pass,
        disks,
        frameOf(view, ctx),
        runtime.proceduralDisks.lastOutput.instances,
      );
    },

    // Only the CAMERA is caller-supplied (the resolved SlabView), so the pick reflects the frame
    // being picked; the instances are the same last-planned set the visual draw used.
    drawPick(pass, view, ctx, _state, { pick }) {
      drawProceduralDiskPick(
        pass,
        pick,
        frameOf(view, ctx),
        runtime.proceduralDisks.lastOutput.instances,
      );
    },
  });
}
