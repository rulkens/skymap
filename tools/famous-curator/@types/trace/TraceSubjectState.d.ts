import type { TraceSubject } from './TraceSubject';

/** The open galaxy; its pixels are kept beside the store, in `TraceResources`. */
export type TraceSubjectState = {
  readonly subject: TraceSubject | null;
  /** The photo's own size, in pixels. */
  readonly width: number;
  readonly height: number;
  readonly error: string | null;
};
