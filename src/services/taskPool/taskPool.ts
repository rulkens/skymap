import type { Plain } from './@types/Plain';
import type { PoolJob } from './@types/PoolJob';
import type { PoolSlot } from './@types/PoolSlot';
import type { TaskName } from './@types/TaskName';
import type { TaskReply } from './@types/TaskReply';
import type { TaskRequest } from './@types/TaskRequest';

import { decodeTaskError } from './decodeTaskError';

const MAX_WORKERS = 2;
let slots: PoolSlot[] | null = null;
const queue: PoolJob[] = [];

function settle(slot: PoolSlot, reply: TaskReply | Error): void {
  const job = slot.job;
  slot.job = null;
  if (reply instanceof Error) job?.reject(reply);
  else if (reply.ok) job?.resolve(reply.value);
  else job?.reject(decodeTaskError(reply));
  pump();
}

function spawnWorker(slot: PoolSlot): Worker {
  const worker = new Worker(new URL('./taskWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<TaskReply>) => settle(slot, e.data);
  // A dead worker (a chunk 404, a crash) never answers: drop it so the slot's next job spawns a
  // fresh one and an asset's retry can succeed.
  worker.onerror = (e) => {
    worker.terminate();
    slot.worker = null;
    settle(slot, new Error(e.message || 'task worker error'));
  };
  return worker;
}

function spawn(): PoolSlot[] {
  // Leave a core for the main thread; one worker on a two-core phone.
  const count = Math.min(MAX_WORKERS, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
  return Array.from({ length: count }, () => {
    const slot: PoolSlot = { worker: null, job: null };
    slot.worker = spawnWorker(slot);
    return slot;
  });
}

function pump(): void {
  for (const job of [...queue]) {
    const all = slots ?? [];
    // Unpinned work takes the highest free worker, so worker 0 stays free for pinned jobs.
    const free = job.pinned
      ? all.find((s, k) => s.job === null && k === 0)
      : [...all].reverse().find((s) => s.job === null);
    if (free === undefined) continue;
    queue.splice(queue.indexOf(job), 1);
    free.job = job;
    try {
      free.worker ??= spawnWorker(free);
      free.worker.postMessage(job.request);
    } catch (e) {
      // e.g. DataCloneError: reject this job and free the slot, which re-enters pump().
      settle(free, e instanceof Error ? e : new Error(String(e)));
    }
  }
}

/**
 * The worker pool behind `runTask`: lazy, persistent, FIFO, one in-flight task per worker.
 * A pinned job waits for worker 0 even while worker 1 idles: that is what pinning costs.
 */
export function enqueueTask(name: TaskName, args: Plain[], pinned: boolean): Promise<Plain> {
  slots ??= spawn();
  return new Promise((resolve, reject) => {
    queue.push({ request: { name, args }, pinned, resolve, reject });
    pump();
  });
}
