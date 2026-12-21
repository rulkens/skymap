import type { Plain } from './@types/Plain';
import type { PoolJob } from './@types/PoolJob';
import type { PoolSlot } from './@types/PoolSlot';
import type { TaskName } from './@types/TaskName';
import type { TaskReply } from './@types/TaskReply';
import type { TaskRequest } from './@types/TaskRequest';

const MAX_WORKERS = 2;
let slots: PoolSlot[] | null = null;
const queue: PoolJob[] = [];
let nextId = 0;

function settle(slot: PoolSlot, reply: TaskReply | Error): void {
  const job = slot.job;
  slot.job = null;
  if (reply instanceof Error) job?.reject(reply);
  else if (reply.ok) job?.resolve(reply.value);
  else job?.reject(new Error(reply.error));
  pump();
}

function spawn(): PoolSlot[] {
  // Leave a core for the main thread; one worker on a two-core phone.
  const count = Math.min(MAX_WORKERS, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
  return Array.from({ length: count }, () => {
    const worker = new Worker(new URL('./taskWorker.ts', import.meta.url), { type: 'module' });
    const slot: PoolSlot = { worker, job: null };
    worker.onmessage = (e: MessageEvent<TaskReply>) => settle(slot, e.data);
    worker.onerror = (e) => settle(slot, new Error(e.message || 'task worker error'));
    return slot;
  });
}

function pump(): void {
  for (const job of [...queue]) {
    const free = (slots ?? []).find((s, k) => s.job === null && (!job.pinned || k === 0));
    if (free === undefined) continue;
    queue.splice(queue.indexOf(job), 1);
    free.job = job;
    free.worker.postMessage(job.request);
  }
}

/**
 * The worker pool behind `runTask`: lazy, persistent, FIFO, one in-flight task per worker.
 * A pinned job waits for worker 0 even while worker 1 idles: that is what pinning costs.
 */
export function enqueueTask(name: TaskName, args: Plain[], pinned: boolean): Promise<Plain> {
  slots ??= spawn();
  return new Promise((resolve, reject) => {
    queue.push({ request: { id: nextId++, name, args }, pinned, resolve, reject });
    pump();
  });
}
