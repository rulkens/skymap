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
  terminated = false;
  throwOnPost: Error | null = null;
  postMessage(request: TaskRequest): void {
    if (this.throwOnPost) throw this.throwOnPost;
    this.sent.push(request);
  }
  terminate(): void {
    this.terminated = true;
  }
  fail(message: string): void {
    this.onerror?.({ message } as ErrorEvent);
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
    requestAt(worker, step);
    worker.reply({ ok: true, value: { pong: step, bytes: new Uint8Array(0) } });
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
  worker.reply({ ok: false, error: 'bad input' });
  await expect(failing).rejects.toThrow('bad input');
  // The failed task freed its worker: the queued call still runs.
  worker.reply({
    ok: true,
    value: { pong: 3, bytes: new Uint8Array(0) },
  });
  await expect(next).resolves.toMatchObject({ pong: 3 });
});

it('a worker error rejects its job and the next job runs on a fresh worker', async () => {
  const runTask = await loadRunTask();
  const failing = runTask('ping', 1);
  const [dead] = StubWorker.all as [StubWorker];
  dead.fail('chunk 404');
  await expect(failing).rejects.toThrow('chunk 404');
  expect(dead.terminated).toBe(true);
  const retry = runTask('ping', 2);
  expect(StubWorker.all).toHaveLength(2);
  const fresh = StubWorker.all[1] as StubWorker;
  expect(fresh.sent.map((r) => r.args[0])).toEqual([2]);
  fresh.reply({ ok: true, value: { pong: 2, bytes: new Uint8Array(0) } });
  await expect(retry).resolves.toMatchObject({ pong: 2 });
});

it('a postMessage throw rejects that job and frees the worker', async () => {
  const runTask = await loadRunTask();
  // Spawn the pool, then make the first post throw.
  const warm = runTask('ping', 0);
  const [worker] = StubWorker.all as [StubWorker];
  worker.reply({ ok: true, value: { pong: 0, bytes: new Uint8Array(0) } });
  await warm;
  worker.throwOnPost = new Error('DataCloneError');
  await expect(runTask('ping', 1)).rejects.toThrow('DataCloneError');
  worker.throwOnPost = null;
  const next = runTask('ping', 2);
  expect(worker.sent.map((r) => r.args[0])).toEqual([0, 2]);
  worker.reply({ ok: true, value: { pong: 2, bytes: new Uint8Array(0) } });
  await expect(next).resolves.toMatchObject({ pong: 2 });
});

it('an unpinned job takes the highest free worker, leaving worker 0 for pinned jobs', async () => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 3 });
  const runTask = await loadRunTask();
  const call = runTask('ping', 1);
  const [w0, w1] = StubWorker.all as [StubWorker, StubWorker];
  expect(w0.sent).toHaveLength(0);
  expect(w1.sent.map((r) => r.args[0])).toEqual([1]);
  w1.reply({ ok: true, value: { pong: 1, bytes: new Uint8Array(0) } });
  await call;
});

it('a pinned job runs on worker 0 while an unpinned one starts at once on worker 1', async () => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 3 });
  const runTask = await loadRunTask();
  const pinned = runTask('fieldModel', {} as never, -1);
  const unpinned = runTask('ping', 1);
  const [w0, w1] = StubWorker.all as [StubWorker, StubWorker];
  expect(w0.sent.map((r) => r.name)).toEqual(['fieldModel']);
  expect(w1.sent.map((r) => r.name)).toEqual(['ping']);
  w0.reply({ ok: true, value: { seq: 1, changed: {} } });
  w1.reply({ ok: true, value: { pong: 1, bytes: new Uint8Array(0) } });
  await Promise.all([pinned, unpinned]);
});

it('inline (no Worker) a task cannot mutate the caller args', async () => {
  vi.unstubAllGlobals();
  const runTask = await loadRunTask();
  const input = { n: 1 };
  const spy = vi.fn();
  const { TASKS } = await import('../../../src/services/taskPool/taskRegistry');
  const row = TASKS.ping;
  vi.spyOn(row, 'load').mockResolvedValue({
    ping: (arg: { n: number }) => {
      arg.n = 99;
      spy();
      return { pong: 0, bytes: new Uint8Array(0) };
    },
  } as never);
  await runTask('ping', input as never);
  expect(spy).toHaveBeenCalled();
  expect(input.n).toBe(1);
});

it('a FormatVersionError thrown in a task reaches the caller as a FormatVersionError through the worker path', async () => {
  const { FormatVersionError } =
    await import('../../../packages/shared/src/data/formatVersionError');
  const { encodeTaskError } = await import('../../../src/services/taskPool/encodeTaskError');
  const runTask = await loadRunTask();
  const call = runTask('ping', 1);
  const [worker] = StubWorker.all as [StubWorker];
  worker.reply(encodeTaskError(new FormatVersionError('asteroids', 1, 2, 'bad version')));
  const error = await call.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(FormatVersionError);
  expect(error).toMatchObject({
    format: 'asteroids',
    found: 1,
    expected: 2,
    message: 'bad version',
  });
});

it('a task throwing an error with an unclonable field still rejects its job through the worker body', async () => {
  const posted: unknown[] = [];
  const fake = {
    onmessage: null as ((e: unknown) => Promise<void>) | null,
    postMessage: (reply: unknown) => void posted.push(reply),
  };
  vi.stubGlobal('self', fake);
  const { TASKS } = await import('../../../src/services/taskPool/taskRegistry');
  const failure = Object.assign(new Error('boom'), { handler: () => {}, code: 7 });
  vi.spyOn(TASKS.ping, 'load').mockResolvedValue({
    ping: () => {
      throw failure;
    },
  } as never);
  await import('../../../src/services/taskPool/taskWorker');
  await fake.onmessage!({ data: { name: 'ping', args: [1] } });
  expect(posted).toEqual([{ ok: false, error: 'boom', name: 'Error', fields: { code: 7 } }]);
});

it('a reply that cannot be posted falls back to a plain failure', async () => {
  const posted: unknown[] = [];
  let first = true;
  const fake = {
    onmessage: null as ((e: unknown) => Promise<void>) | null,
    postMessage: (reply: unknown) => {
      if (first) {
        first = false;
        throw new Error('DataCloneError');
      }
      posted.push(reply);
    },
  };
  vi.stubGlobal('self', fake);
  const { TASKS } = await import('../../../src/services/taskPool/taskRegistry');
  vi.spyOn(TASKS.ping, 'load').mockResolvedValue({
    ping: () => {
      throw new Error('boom');
    },
  } as never);
  await import('../../../src/services/taskPool/taskWorker');
  await fake.onmessage!({ data: { name: 'ping', args: [1] } });
  expect(posted).toEqual([{ ok: false, error: 'boom' }]);
});
