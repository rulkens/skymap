/**
 * terrainPickMarkerPass — the `terrain-pick-marker` debug overlay: a fresh terrain pick
 * under the cursor EVERY frame (stateless: no memo, no warm start), drawn as an analytic
 * sphere of the user-set WORLD radius into the body row's `foreground:0` step, where the
 * tiles bury part of it; the buried fraction is the measurement. Nothing runs with the
 * toggle off. A MISS draws nothing: `latchSurfaceGesture`'s datum fallback is camera feel.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { isSurfaceTileBodyId } from '../../surfaceTiles/format/utils/isSurfaceTileBodyId';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import { drawTerrainPickMarker } from '../render/draw/drawTerrainPickMarker';
import { terrainPickUnderCursor } from '../present/terrainPickUnderCursor';

export function terrainPickMarkerPass(runtime: BodyRuntime): ContentPass {
  return defineContentPass({
    name: 'terrain-pick-marker',

    drawRenderers: () => ({ marker: runtime.terrainPickMarkerRenderer }),

    enabled(state, _ctx, view) {
      if (!state.settings.terrainPickMarker.enabled) return false;
      if (runtime.terrainPickCursor.texPx === null) return false;
      if (view.slab.frame.kind !== 'body-m') return false;
      if (!isSurfaceTileBodyId(view.slab.frame.hostId)) return false;
      // A non-empty cut signals THIS body is the one the tile stream serves; `heightAt` answers 0 for any other.
      return runtime.surfaceTiles.plan.cut.length > 0;
    },

    draw(pass, view, ctx, state, { marker }) {
      const cursorTexPx = runtime.terrainPickCursor.texPx;
      if (cursorTexPx === null || view.slab.frame.kind !== 'body-m') return;
      const bodyId = view.slab.frame.hostId;
      // A place hosts no terrain, so the registry guard is what makes the host a body.
      if (!isSurfaceTileBodyId(bodyId)) return;
      const pose = ctx.bodyPose(bodyId);
      if (pose === null) return;

      const pick = terrainPickUnderCursor({
        tiles: runtime.surfaceTiles,
        bodyId,
        pose,
        cursorPx: cursorTexPx,
        viewportPx: view.viewportPx,
        frustum: ctx.frustum,
      });
      if (pick === null) return;

      const eyeM = pose.eyeRelBodyM;
      const centreRelEyeM: Vec3 = [
        pick.pointM[0] - eyeM[0],
        pick.pointM[1] - eyeM[1],
        pick.pointM[2] - eyeM[2],
      ];
      // Nothing is drawn once the sphere would swallow the eye: the billboard proxy has no
      // plane in front of the eye there (`terrainPickMarker/io.wesl`'s MAX_SIN_THETA).
      const radiusM = state.settings.terrainPickMarker.radiusM;
      if (!(radiusM > 0) || radiusM >= Math.hypot(...centreRelEyeM)) return;

      const basis = pose.basisM;
      drawTerrainPickMarker(pass, marker, {
        // Eye-relative like `surfaceTile/vertex.wesl`'s projection, so analytic and rasterised depth agree.
        vp: view.vp,
        centreRelEyeM,
        radiusM,
        camRight: [basis[0], basis[1], basis[2]],
        camUp: [basis[3], basis[4], basis[5]],
      });
    },
  });
}
