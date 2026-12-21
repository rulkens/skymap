import type { Plain } from './@types/Plain';
import type { TaskFn } from './@types/TaskFn';
import type { TaskFnOf } from './@types/TaskFnOf';
import type { TaskName } from './@types/TaskName';
import type { TaskRow } from './@types/TaskRow';
import { enqueueTask } from './taskPool';
import { TASKS } from './taskRegistry';

/**
 * Run a registered task off the main thread and resolve with its result. Args are cloned (the
 * caller keeps its data); result buffers are transferred. Under Node there is no `Worker`, so
 * the task runs inline through the same registry, on cloned args so a task that mutates its input
 * behaves as it does through the worker.
 */
export async function runTask<N extends TaskName>(
  name: N,
  ...args: Parameters<TaskFnOf<N>>
): Promise<Awaited<ReturnType<TaskFnOf<N>>>> {
  const row: TaskRow = TASKS[name];
  if (typeof Worker === 'undefined') {
    const mod: Record<string, TaskFn> = await row.load();
    return (await (mod[name] as (...a: Plain[]) => Plain)(
      ...structuredClone(args as Plain[]),
    )) as never;
  }
  return (await enqueueTask(name, args as Plain[], row.pin === true)) as never;
}
