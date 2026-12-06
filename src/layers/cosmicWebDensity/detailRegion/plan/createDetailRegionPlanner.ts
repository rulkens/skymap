/**
 * createDetailRegionPlanner — once per frame in PRELUDE, before the per-view accumulation and march
 * read its value: a dome's faces share one region, keyed by the anchor eye. Region bookkeeping lives
 * here and not in the pass's draw because the accumulation cap stops drawing at rest, and the bricks
 * must still stream (spec §6.4).
 */
import type { FrameContentPlanner } from '../../../../@types/engine/frame/FrameContentPlanner';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../../@types/engine/frame/ReadyFrameContext';
import type { FadeValueOf } from '../../../../@types/animation/FadeValueOf';
import type { ShowKey } from '../../../../@types/animation/ShowKey';
import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';
import type { DetailRegionFrame } from '../@types/DetailRegionFrame';
import type { DetailRegionHost } from '../@types/DetailRegionHost';

type DetailRegionPlannerDeps<Id extends string, K extends ShowKey> = {
  readonly name: string;
  readonly fade: K;
  readonly rows: readonly { readonly id: Id }[];
  readonly host: () => DetailRegionHost<Id>;
  /** True when this field wants a region this frame (opacity, intensity, committed slot, storage). */
  readonly wants: (
    id: Id,
    state: PassState,
    snapshot: ReadyFrameContext,
    fade: FadeValueOf<K>,
  ) => boolean;
  /** The target's scale: a view's `drawPxPerRad` over it is the gate's pixels per radian. */
  readonly targetScale: number;
  readonly bricksByTier: Readonly<Record<Tier, number>>;
};

export function createDetailRegionPlanner<Id extends string, K extends ShowKey>(
  deps: DetailRegionPlannerDeps<Id, K>,
): Extract<FrameContentPlanner<DetailRegionFrame<Id>, K>, { scope: 'once' }> {
  const plan = (
    snapshot: ReadyFrameContext,
    views: readonly FrameView[],
    state: PassState,
    fade: FadeValueOf<K>,
  ) => {
    const k = deps.bricksByTier[state.tier];
    const wanted = new Map(
      deps.rows
        .filter((row) => deps.wants(row.id, state, snapshot, fade))
        .map((row) => [row.id, k]),
    );
    const anchor = views[0]!;
    const gatePxPerRad = Math.max(...views.map((view) => view.drawPxPerRad / deps.targetScale));
    const value = deps
      .host()
      .frame(wanted, anchor.drawCamPos, gatePxPerRad, state.frameIndex, snapshot.nowMs);
    // As planVolumeAccumulation: motion never holds settled(), a shot at rest waits for the region.
    return {
      value,
      awake: value.busy,
      settling: false,
      loading: value.busy && anchor.stillFrames > 0,
    };
  };
  return {
    name: deps.name,
    scope: 'once',
    fade: deps.fade,
    // The rest tuple is `[fade: FadeValueOf<K>]` once K is narrowed; generic K cannot say so.
    plan: (snapshot, views, state, ...rest: unknown[]) =>
      plan(snapshot, views, state, rest[0] as FadeValueOf<K>),
  } as Extract<FrameContentPlanner<DetailRegionFrame<Id>, K>, { scope: 'once' }>;
}
