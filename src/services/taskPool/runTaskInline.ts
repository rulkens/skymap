import type { Plain } from './@types/Plain';
import type { TaskFn } from './@types/TaskFn';
import type { TaskName } from './@types/TaskName';
import { TASKS } from './taskRegistry';

/**
 * Run a task on this thread, on cloned args so a task that mutates its input behaves as it does
 * through the worker. Reached only from `runTask`, behind a dev-only branch: a production build
 * must not reach `TASKS` from the main graph (see `pinnedTasks.ts`).
 */
export async function runTaskInline(name: TaskName, args: Plain[]): Promise<Plain> {
  const mod: Record<string, TaskFn> = await TASKS[name].load();
  return (await (mod[name] as (...a: Plain[]) => Plain | Promise<Plain>)(
    ...structuredClone(args),
  )) as Plain;
}
