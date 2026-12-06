import type { FadeValueOf } from '../../../animation/FadeValueOf';
import type { ShowKey } from '../../../animation/ShowKey';
import type { PassState } from '../../../engine/frame/PassState';
import type { ReadyFrameContext } from '../../../engine/frame/ReadyFrameContext';
import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';
import type { DetailRegionHost } from './DetailRegionHost';

/** What a Layer hands `createDetailRegionPlanner`: its fields, its host and its wanting rule. */
export type DetailRegionPlannerDeps<Id extends string, K extends ShowKey> = {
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
