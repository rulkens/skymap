import type { Plain } from './Plain';
import type { TaskRequest } from './TaskRequest';

/** PoolJob: a queued call. `pinned` jobs may only run on worker 0. */
export type PoolJob = {
  readonly request: TaskRequest;
  readonly pinned: boolean;
  readonly resolve: (value: Plain) => void;
  readonly reject: (error: Error) => void;
};
