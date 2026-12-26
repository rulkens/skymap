import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { StarCatalogSettings } from '../../@types/StarCatalogSettings';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarCatalogRuntime } from '../../@types/StarCatalogRuntime';
import type { StarCutInputs } from '../@types/StarCutInputs';
import { NEAR0 } from '../../../../services/engine/frame/slabs';
import {
  STAR_GLOW_MIN_PX,
  STAR_PICK_MIN_RADIUS_PX,
  STAR_SIZE_REF_PX,
} from '../../../../data/rendering/starCullSlack.constants';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { frustumPlanesFromViewProj } from '../../../../utils/camera/frustum/frustumPlanesFromViewProj';
import { starExposureRamp } from '../../../../utils/photometry/starExposureRamp';
import { starSourcesInBand } from './starSourcesInBand';
import { FLOATS_PER_VIEW } from '../../../../services/gpu/octree/octreeCutLayout';

/**
 * This frame's GPU cut inputs, or `null` when no source has a value above 0 in band.
 * `settings` supplies the appearance knobs only; `fade` is the star entry's handed value,
 * its `survey` band measured at `views[0]`.
 * `views[0]` is the anchor — its eye is the cut's origin; every view's NEAR0
 * frustum is rebased about that origin in f64 (the cancellation discipline
 * `cutIo.wesl` keeps for node boxes) and the cut keeps a node any of them
 * sees.
 */
export function starCutInputs(
  runtime: Pick<StarCatalogRuntime, 'surveys' | 'catalogs'>,
  settings: StarCatalogSettings,
  fade: Readonly<Record<StarCatalogId, number>>,
  views: readonly FrameView[],
): StarCutInputs | null {
  const view = views[0]!;
  const originMpc: Vec3 = [view.drawCamPos[0], view.drawCamPos[1], view.drawCamPos[2]];
  const camDistMpc = Math.hypot(originMpc[0], originMpc[1], originMpc[2]);
  const inBand = starSourcesInBand(runtime, fade);
  if (inBand.length === 0) return null;

  const planes = new Float32Array(views.length * FLOATS_PER_VIEW);
  // The widest view (fewest pixels per radian) needs the most angular slack.
  let pxPerRad = Infinity;
  for (let v = 0; v < views.length; v++) {
    const rebased = narrowMat4(rebaseViewProj(views[v]!.slabs[NEAR0]!.vp, originMpc));
    frustumPlanesFromViewProj(
      rebased,
      planes.subarray(v * FLOATS_PER_VIEW, (v + 1) * FLOATS_PER_VIEW),
    );
    pxPerRad = Math.min(pxPerRad, views[v]!.drawPxPerRad);
  }

  return {
    cut: {
      originMpc,
      planes,
      refineThreshold: settings.refineThreshold,
      worldSpread: Math.max(1, (settings.sizePx / STAR_SIZE_REF_PX) * settings.glowOverlap),
      // Pick, not leaf: the widest footprint any consumer paints.
      leafMarginRad:
        Math.max(STAR_GLOW_MIN_PX * (settings.sizePx / STAR_SIZE_REF_PX), STAR_PICK_MIN_RADIUS_PX) /
        pxPerRad,
      // The committed tier, not the requested one: during a tier reload the
      // old catalog keeps drawing at the budget it was loaded under. The
      // renderer holds a catalog only once its slot commits, so the skip
      // never drops a drawing source.
      sources: inBand.flatMap(({ source, entry, opacity }) => {
        const tier = runtime.catalogs.get(source)?.committed()?.req.tier;
        if (tier === undefined) return [];
        return [{ source, opacity, drawBudget: entry.budgets[tier].drawBudget }];
      }),
    },
    nowMs: view.snapshot.nowMs,
    sizePx: settings.sizePx,
    // DISPLAY exposure (see `starExposureRamp`), on the cut origin's distance.
    brightness:
      settings.brightness *
      starExposureRamp(
        camDistMpc,
        settings.exposureNearX,
        settings.exposureMidX,
        settings.exposureFarX,
      ),
    glowOverlap: settings.glowOverlap,
    aggregateIntensityCap: settings.aggregateIntensityCap,
  };
}
