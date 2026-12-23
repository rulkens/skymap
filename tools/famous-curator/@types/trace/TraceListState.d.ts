import type { TraceSubjectEntry } from './TraceSubjectEntry';

export type TraceListState = {
  readonly subjects: readonly TraceSubjectEntry[];
  readonly activeId: string | null;
};
