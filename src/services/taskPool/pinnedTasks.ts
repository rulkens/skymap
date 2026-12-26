import type { TaskName } from './@types/TaskName';

/**
 * PINNED_TASKS: tasks whose every call goes to worker 0, because they keep state in their module
 * scope. It lives apart from `TASKS` so the main thread can read it without importing the task
 * loaders: a main-graph reference to a loader makes Vite emit a second, never-fetched copy of the
 * task chunk.
 */
export const PINNED_TASKS: ReadonlySet<TaskName> = new Set<TaskName>(['fieldModel']);
