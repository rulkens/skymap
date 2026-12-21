import type { TaskFn } from './TaskFn';

/**
 * TaskRow: one `TASKS` entry. `load` is a lazy `import()` so a task's code reaches only the
 * worker; its module's single export is named for the row key. A task that keeps state in its
 * module scope is pinned to worker 0 through `PINNED_TASKS`, not here: rows are not main-safe.
 */
export type TaskRow = {
  readonly load: () => Promise<Record<string, TaskFn>>;
};
