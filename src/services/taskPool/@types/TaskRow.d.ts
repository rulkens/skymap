import type { TaskFn } from './TaskFn';

/**
 * TaskRow: one `TASKS` entry. `load` is a lazy `import()` so a task's code reaches only the
 * worker; its module's single export is named for the row key. `pin` sends every call to
 * worker 0, for a task that keeps state in its module scope.
 */
export type TaskRow = {
  readonly load: () => Promise<Record<string, TaskFn>>;
  readonly pin?: true;
};
