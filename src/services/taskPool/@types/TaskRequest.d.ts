import type { TaskName } from './TaskName';
import type { Plain } from './Plain';

/** TaskRequest: main to worker; `id` pairs the reply with its promise. */
export type TaskRequest = { readonly id: number; readonly name: TaskName; readonly args: Plain[] };
