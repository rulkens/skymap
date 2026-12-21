import type { TASKS } from '../taskRegistry';

/** TaskName: a row key of `TASKS`. */
export type TaskName = keyof typeof TASKS;
