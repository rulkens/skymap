import type { TASKS } from '../taskRegistry';
import type { TaskName } from './TaskName';

/** TaskFnOf: the function a row's module exports under the row's own key. */
export type TaskFnOf<N extends TaskName> =
  Awaited<ReturnType<(typeof TASKS)[N]['load']>> extends infer M
    ? N extends keyof M
      ? M[N]
      : never
    : never;
