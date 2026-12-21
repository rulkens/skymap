import type { Plain } from './@types/Plain';
import type { TaskFnOf } from './@types/TaskFnOf';
import type { TaskName } from './@types/TaskName';
import { PINNED_TASKS } from './pinnedTasks';
import { enqueueTask } from './taskPool';

/**
 * Run a registered task off the main thread and resolve with its result. Args are cloned (the
 * caller keeps its data); result buffers are transferred. Under Node (tests, dev tooling) there
 * is no `Worker`, so the task runs inline. That branch folds away in a production build, so the
 * main graph never imports the task registry.
 */
export async function runTask<N extends TaskName>(
  name: N,
  ...args: Parameters<TaskFnOf<N>>
): Promise<Awaited<ReturnType<TaskFnOf<N>>>> {
  if (!import.meta.env.PROD && typeof Worker === 'undefined') {
    const { runTaskInline } = await import('./runTaskInline');
    return (await runTaskInline(name, args as Plain[])) as never;
  }
  return (await enqueueTask(name, args as Plain[], PINNED_TASKS.has(name))) as never;
}
