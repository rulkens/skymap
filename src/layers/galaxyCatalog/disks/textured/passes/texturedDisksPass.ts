/**
 * texturedDisksPass — LOD-2 textured galaxy thumbnails (3D-oriented disks), from
 * the disks the shared planner walk left on the subsystem earlier this frame.
 * In the sky-capture roster (Ruling 6): without it the black-hole lens quad
 * covered the real textured LMC/SMC/M31 with a cubemap that never had them.
 */

import type { ContentPass } from '../../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../../services/engine/frame/defineContentPass';
import { drawTexturedDisks } from '../render/draw/drawTexturedDisks';
import type { GalaxyCatalogRuntime } from '../../../@types/GalaxyCatalogRuntime';

export function texturedDisksPass(runtime: GalaxyCatalogRuntime): ContentPass {
  return defineContentPass({
    name: 'textured-disks',

    drawRenderers: () => ({ renderer: runtime.texturedDiskRenderer }),

    enabled(state) {
      if (!state.settings.thumbnails.enabled) return false;
      return runtime.texturedDisks.lastOutput.disks.length > 0;
    },

    draw(pass, view, ctx, _state, { renderer }) {
      // Capture-safe: `disks` was computed ONCE this frame from the REAL
      // camera, upstream of the capture sweep, so a capture face's per-face ctx
      // can never cull a galaxy the real observer's gates already admitted.
      const { disks } = runtime.texturedDisks.lastOutput;
      if (disks.length === 0) return;
      drawTexturedDisks(
        pass,
        renderer,
        view.vp,
        view.viewportPx,
        ctx.drawPxPerRad,
        view.camPos,
        runtime.focusBindGroup,
        runtime.texturedDiskViews,
        disks,
        // Each call's `@group(0)` camera uniform needs its own physical buffer (the
        // renderer's ring); the instance buffer needs none, every call re-uploads the same `disks`.
        ctx.viewSlot,
      );
    },
  });
}
