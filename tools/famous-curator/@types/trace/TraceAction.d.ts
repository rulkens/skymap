import type { TraceDoc } from './TraceDoc';

export type TraceAction =
  | { readonly type: 'load'; readonly doc: TraceDoc }
  | { readonly type: 'edit'; readonly edit: (doc: TraceDoc) => TraceDoc; readonly stroke?: string }
  | { readonly type: 'endStroke' }
  | { readonly type: 'undo' }
  | { readonly type: 'redo' };
