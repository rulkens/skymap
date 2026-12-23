import type { TraceSubjectEntry } from './TraceSubjectEntry';

export type TraceListState = {
  readonly subjects: readonly TraceSubjectEntry[];
  readonly activeId: string | null;
  /** Why the list could not be read. */
  readonly error: string | null;
};
