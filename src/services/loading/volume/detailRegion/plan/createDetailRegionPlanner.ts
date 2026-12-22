/**
 * createDetailRegionPlanner — once per frame in PRELUDE, before the per-view accumulation and march
 * read its value: a dome's faces share one region, keyed by the anchor eye. Region bookkeeping lives
 * here and not in the pass's draw because the accumulation cap stops drawing at rest, and the bricks
 * must still stream (spec §6.4).
 */
import type { FrameContentPlanner } from '../../../../../@types/engine/frame/FrameContentPlanner';
import type { ShowKey } from '../../../../../@types/animation/ShowKey';
import type { DetailRegionFrame } from '../../../../../@types/loading/volume/detailRegion/DetailRegionFrame';
import type { DetailRegionPlannerDeps } from '../../../../../@types/loading/volume/detailRegion/DetailRegionPlannerDeps';

export function createDetailRegionPlanner<Id extends string, K extends ShowKey>(
  deps: DetailRegionPlannerDeps<Id, K>,
): Extract<FrameContentPlanner<DetailRegionFrame<Id>, K>, { scope: 'once' }> {
  // Generic K cannot spell the rest tuple `plan` receives, so the body runs on the erased deps.
  const erased = deps as DetailRegionPlannerDeps<Id, ShowKey>;
  return {
    name: erased.name,
    scope: 'once',
    fade: erased.fade,
    plan(snapshot, views, state, fade) {
      const k = erased.bricksByTier[state.tier];
      const wanted = new Map(
        erased.rows
          .filter((row) => erased.wants(row.id, state, snapshot, fade))
          .map((row) => [row.id, k]),
      );
      const anchor = views[0]!;
      const scale = erased.targetScale(state);
      const gatePxPerRad = Math.max(...views.map((view) => view.drawPxPerRad / scale));
      const value = erased
        .host()
        .frame(wanted, anchor.drawCamPos, gatePxPerRad, state.frameIndex, snapshot.nowMs);
      // As planVolumeAccumulation: motion never holds settled(), a shot at rest waits for the region.
      return {
        value,
        awake: value.busy,
        settling: false,
        loading: value.busy && anchor.stillFrames > 0,
      };
    },
  } as FrameContentPlanner<DetailRegionFrame<Id>> as Extract<
    FrameContentPlanner<DetailRegionFrame<Id>, K>,
    { scope: 'once' }
  >;
}
