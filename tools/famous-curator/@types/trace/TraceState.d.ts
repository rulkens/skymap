import type { History } from '../../../../src/@types/history/History';
import type { TraceDoc } from './TraceDoc';
import type { TraceDocBase } from './TraceDocBase';

export type TraceState = {
  readonly history: History<TraceDoc>;
  /** Label of the edit in hand; edits sharing it (one drag) make one undo step. */
  readonly stroke: string | null;
  /** Bumps on every change the owner made, so loading a galaxy never saves. */
  readonly revision: number;
  readonly base: TraceDocBase;
};
