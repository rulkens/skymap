import type { ShowKey } from '../../../../@types/animation/ShowKey';
import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { ScalarVolumePassRow } from '../../../../@types/engine/frame/ScalarVolumePassRow';
import type { VolumeFieldLiveness } from '../../../../@types/rendering/VolumeFieldLiveness';
import type { Ready } from '../../../../@types/rendering/Ready';
import type { VolumeFieldDef } from '../../../gpu/renderers/volumeField/@types/VolumeFieldDef';
import type { VolumeLevelsDef } from '../../../gpu/renderers/volumeField/@types/VolumeLevelsDef';
import { drawVolumeFields } from '../../../gpu/renderers/volumeField/render/draw/drawVolumeFields';

/**
 * createScalarVolumePass — shared factory behind a half-resolution
 * scalar-volume raymarch content pass: draws into `row.targetId`, gated by
 * `row.liveness` (see `ScalarVolumePassRow.d.ts`). Passes the TARGET's size,
 * not the canvas's, as `viewportPx` (and scales `pxPerRad` to it): the camera
 * prefix describes the target the fragments land in, which is smaller than
 * the canvas.
 */
export function createScalarVolumePass<Id extends string, K extends ShowKey = ShowKey>(
  row: ScalarVolumePassRow<Id, K>,
): ContentPass<K> {
  const erased = row as ScalarVolumePassRow<Id>;
  // The cast bridges `K`'s conditional `fade`: the row's own `fade` and value carry over as-is.
  return {
    name: erased.name,
    fade: erased.fade,

    drawRenderers: (state) => ({
      field: erased.renderer,
      ...(erased.levelsWanted(state) ? { levels: erased.levels } : {}),
    }),

    enabled(state, ctx, _view, fade) {
      return erased.liveness(state, ctx, fade) !== null;
    },

    draw(pass, view, ctx, state, renderers, fade) {
      const liveness = erased.liveness(state, ctx, fade);
      const jitterMask = state.gpu.jitterMask;
      if (liveness === null || jitterMask === null) return;

      // `levels` is absent unless `levelsWanted` declared it.
      const { field, levels } = renderers as {
        field: Ready<VolumeFieldDef>;
        levels?: Ready<VolumeLevelsDef>;
      };
      const { width: vw, height: vh } = ctx.snapshot.renderTargets.sizeOf(row.targetId);
      drawVolumeFields(pass, field, levels, {
        // The renderer's field map is keyed by plain string; `Id` is this row's own narrowing of it.
        ...(liveness as unknown as VolumeFieldLiveness<string>),
        viewProj: view.vp,
        viewportPx: [vw, vh],
        // A target spanning the same frustum in fewer rows scales the focal
        // term with its height (as `drawStarCut` does for its half-res row).
        pxPerRad: ctx.drawPxPerRad * (vh / ctx.canvasSize.height),
        cameraPosWorld: view.camPos,
        jitterMask,
        inputs: erased.inputs(state, ctx),
      });
    },
  } as ContentPass as ContentPass<K>;
}
