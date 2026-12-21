/**
 * blackHoleMarkerPass — one additive glint per `BLACK_HOLES` row at its anchor,
 * the hole's far-field presence until its lens engages, drawn through the
 * Layer's own `bodyGlintRenderer` instance. It carries none of the seeded
 * glints' apparent-size or solar-system backdrop fades: a hole is meant to read
 * from anywhere in its own foreground band. NEAR0 + camera-relative anchors paired
 * with a rebased vp, the same f64 seam as `bodyGlintsPass`.
 * `drawPick` stamps each hole while its marker shows (`blackHolePickable`);
 * inside the band, where only the caption shows, the caption takes the click.
 * Outside a focus sphere the marker dims and leaves the pick, like the stars.
 */

import { drawBodyGlints } from '../../../../services/gpu/renderers/bodies/render/draw/drawBodyGlints';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { BodyPointPick } from '../../../../@types/rendering/bodyPickRenderer/BodyPointPick';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { BlackHolesRuntime } from '../../@types/BlackHolesRuntime';
import { BLACK_HOLES } from '../data/blackHoles';
import { packPickWord } from '../../../../data/selectionEncoding';
import { GLINT_MIN_BRIGHTNESS } from '../../../../data/rendering/glintMinBrightness';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import { BODY_GLINT_INSTANCE_FLOATS } from '../../../../data/rendering/bodyGlintInstanceFloats';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { blackHoleAnchorId } from '../present/blackHoleAnchorId';
import { blackHoleMarkerBrightness } from '../present/blackHoleMarkerBrightness';
import { blackHolePickable } from '../present/blackHolePickable';
import { focusAlphaMultiplier } from '../../../../utils/structure/focusAlphaMultiplier';
import { drawBodyPickPoints } from '../../../../services/gpu/renderers/bodies/render/draw/drawBodyPickPoints';

export function blackHoleMarkerPass(runtime: BlackHolesRuntime): ContentPass {
  // Reused across frames: the hot path allocates nothing.
  const staging = new Float32Array(BLACK_HOLES.length * BODY_GLINT_INSTANCE_FLOATS);

  return defineContentPass({
    name: 'black-hole-marker',

    drawRenderers: () => ({ markerRenderer: runtime.markerRenderer }),

    pickRenderers: (state) => ({ picks: state.gpu.bodyPickRenderer }),

    enabled(state, ctx, _view) {
      const states = sceneBodyStates(state, ctx);
      return BLACK_HOLES.some(
        (row) => blackHoleMarkerBrightness(row, ctx.drawCamPos, states) > GLINT_MIN_BRIGHTNESS,
      );
    },

    pickEnabled(state, ctx, _view) {
      if (state.gpu.bodyPickRenderer === null) return false;
      return BLACK_HOLES.some((row) => blackHolePickable(row, state, ctx));
    },

    draw(pass, view, ctx, state, { markerRenderer }) {
      const states = sceneBodyStates(state, ctx);
      const camPos = view.camPos;
      let count = 0;
      for (const row of BLACK_HOLES) {
        const brightness = blackHoleMarkerBrightness(row, camPos, states);
        if (brightness <= GLINT_MIN_BRIGHTNESS) continue;
        const positionMpc = states.get(blackHoleAnchorId(row))!.positionMpc;
        const base = count * BODY_GLINT_INSTANCE_FLOATS;
        staging[base + 0] = positionMpc[0] - camPos[0];
        staging[base + 1] = positionMpc[1] - camPos[1];
        staging[base + 2] = positionMpc[2] - camPos[2];
        staging[base + 3] = row.glintTint[0];
        staging[base + 4] = row.glintTint[1];
        staging[base + 5] = row.glintTint[2];
        staging[base + 6] = brightness * focusAlphaMultiplier(positionMpc, ctx.snapshot.focus);
        count++;
      }
      if (count === 0) return;
      const rebasedVp = narrowMat4(rebaseViewProj(view.slab.vp, camPos));
      drawBodyGlints(
        pass,
        markerRenderer,
        staging,
        count,
        rebasedVp,
        view.viewportPx,
        ctx.drawPxPerRad,
      );
    },

    drawPick(pass, view, ctx, state, { picks: pickRenderer }) {
      const states = sceneBodyStates(state, ctx);
      const camPos = view.camPos;
      const points: BodyPointPick[] = [];
      BLACK_HOLES.forEach((row, rowIndex) => {
        if (!blackHolePickable(row, state, ctx)) return;
        const positionMpc = states.get(blackHoleAnchorId(row))!.positionMpc;
        points.push({
          posRelCamMpc: [
            positionMpc[0] - camPos[0],
            positionMpc[1] - camPos[1],
            positionMpc[2] - camPos[2],
          ] as Vec3,
          // The code + row index `blackHoleSelectionRow` resolves.
          packedId: packPickWord(runtime.pickCode, rowIndex),
        });
      });
      if (points.length === 0) return;
      drawBodyPickPoints(pass, pickRenderer, {
        callKey: `black-holes-${view.slab.index}`,
        vp: narrowMat4(rebaseViewProj(view.slab.vp, camPos)),
        viewportPx: view.viewportPx,
        pxPerRad: ctx.drawPxPerRad,
        points,
      });
    },
  });
}
