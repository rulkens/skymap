import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { TaskReply } from '../../../src/services/taskPool/@types/TaskReply';
import type { TaskRequest } from '../../../src/services/taskPool/@types/TaskRequest';

// A stub `Worker` that never answers by itself: the test replies, so it can see what the pool
// has sent so far.
class StubWorker {
  static all: StubWorker[] = [];
  sent: TaskRequest[] = [];
  onmessage: ((e: MessageEvent<TaskReply>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  constructor() {
    StubWorker.all.push(this);
  }
  postMessage(request: TaskRequest): void {
    this.sent.push(request);
  }
  reply(reply: TaskReply): void {
    this.onmessage?.({ data: reply } as MessageEvent<TaskReply>);
  }
}

const requestAt = (worker: StubWorker, i: number): TaskRequest => {
  const request = worker.sent[i];
  if (request === undefined) throw new Error(`no request ${i} sent`);
  return request;
};

beforeEach(() => {
  StubWorker.all = [];
  vi.resetModules();
  vi.stubGlobal('Worker', StubWorker);
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
});
afterEach(() => vi.unstubAllGlobals());

const loadRunTask = async () => (await import('../../../src/services/taskPool/runTask')).runTask;

it('runTask resolves in call order through a one-worker FIFO', async () => {
  const runTask = await loadRunTask();
  const settled: number[] = [];
  const calls = [1, 2, 3].map((n) => runTask('ping', n).then(() => settled.push(n)));
  const [worker] = StubWorker.all as [StubWorker];
  expect(StubWorker.all).toHaveLength(1);
  expect(worker.sent.map((r) => r.args[0])).toEqual([1]);
  for (let step = 0; step < 3; step++) {
    const { id } = requestAt(worker, step);
    worker.reply({ id, ok: true, value: { pong: step, bytes: new Uint8Array(0) } });
    await Promise.resolve();
    expect(worker.sent.map((r) => r.args[0])).toEqual([1, 2, 3].slice(0, step + 2));
  }
  await Promise.all(calls);
  expect(settled).toEqual([1, 2, 3]);
});

it('a task throw rejects with its message', async () => {
  const runTask = await loadRunTask();
  const failing = runTask('ping', 1);
  const next = runTask('ping', 2);
  const [worker] = StubWorker.all as [StubWorker];
  worker.reply({ id: requestAt(worker, 0).id, ok: false, error: 'bad input' });
  await expect(failing).rejects.toThrow('bad input');
  // The failed task freed its worker: the queued call still runs.
  worker.reply({
    id: requestAt(worker, 1).id,
    ok: true,
    value: { pong: 3, bytes: new Uint8Array(0) },
  });
  await expect(next).resolves.toMatchObject({ pong: 3 });
});
