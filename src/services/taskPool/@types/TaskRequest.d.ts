import type { TaskName } from './TaskName';
import type { Plain } from './Plain';

/** TaskRequest: main to worker. */
export type TaskRequest = { readonly name: TaskName; readonly args: Plain[] };
