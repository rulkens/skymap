/**
 * The pool's worker body: runs each request's task and replies. Task modules load lazily on
 * first use, so a worker only carries the code of tasks it has run.
 */
import type { Plain } from './@types/Plain';
import type { TaskFn } from './@types/TaskFn';
import type { TaskReply } from './@types/TaskReply';
import type { TaskRequest } from './@types/TaskRequest';
import { TASKS } from './taskRegistry';
import { transferablesOf } from './transferablesOf';

self.onmessage = async ({ data: { id, name, args } }: MessageEvent<TaskRequest>) => {
  try {
    const mod: Record<string, TaskFn> = await TASKS[name].load();
    const value = (await (mod[name] as (...a: Plain[]) => Plain | Promise<Plain>)(
      ...args,
    )) as Plain;
    const reply: TaskReply = { id, ok: true, value };
    self.postMessage(reply, { transfer: transferablesOf(value) });
  } catch (e) {
    const reply: TaskReply = { id, ok: false, error: e instanceof Error ? e.message : String(e) };
    self.postMessage(reply);
  }
};
