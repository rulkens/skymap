import type { TraceImages } from './TraceImages';

/** What is too big for the store: the open galaxy's pixels. */
export type TraceResources = {
  images: TraceImages | null;
};
