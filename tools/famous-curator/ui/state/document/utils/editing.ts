import { original, type Draft, type PayloadAction } from '@reduxjs/toolkit';
import { pushHistory } from '../../../../../../src/utils/history/pushHistory';
import type { TraceDoc } from '../../../../@types/trace/TraceDoc';
import type { TraceDocBase } from '../../../../@types/trace/TraceDocBase';
import type { TraceState } from '../../../../@types/trace/TraceState';

/**
 * One change to the open document. The curve helpers are pure and share what they keep, so they
 * get the plain state under Immer's draft. A change of nothing is no undo step and no save.
 */
export function editing<P>(
  change: (doc: TraceDoc, payload: P, base: TraceDocBase) => TraceDoc,
  stroke?: string,
) {
  return (draft: Draft<TraceState>, action: PayloadAction<P>): TraceState | void => {
    const state = original(draft)!;
    const { history, revision, base } = state;
    const doc = change(history.now, action.payload, base);
    if (doc === history.now) return;
    return {
      base,
      // An edit outside a stroke is its own undo step: no other shares its name.
      history: pushHistory(history, doc, stroke ?? `#${revision}`),
      stroke: stroke ?? null,
      revision: revision + 1,
    };
  };
}
