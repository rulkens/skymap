// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { doneToggled } from '../../../../tools/famous-curator/ui/state/document/documentSlice';
import {
  galaxyRequested,
  reloadRequested,
  viewOpened,
} from '../../../../tools/famous-curator/ui/state/list/listSlice';
import {
  flushRequested,
  retryRequested,
  saveFailed,
  saveSlice,
  saveWritten,
} from '../../../../tools/famous-curator/ui/state/save/saveSlice';
import { createTraceStore } from '../../../../tools/famous-curator/ui/store/createTraceStore';

vi.mock('../../../../tools/famous-curator/ui/trace/utils/loadTraceImages', () => ({
  loadTraceImages: async () => ({ width: 100, height: 100, photoUrl: 'blob:x' }),
}));

const disc = { centerPx: [50, 50], radiusPx: 40, paDeg: 0, axisRatio: 1 };
const writes: { url: string; base: string }[] = [];
let answer = 200;
let listAnswer = 200;
let broken: string | undefined;

beforeEach(() => {
  writes.length = 0;
  answer = 200;
  listAnswer = 200;
  broken = undefined;
  localStorage.clear();
  URL.revokeObjectURL = () => {};
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const id = url.split('/').at(-1)!;
    if (init?.method) {
      writes.push({ url, base: new Headers(init.headers).get('X-Annotation-Base')! });
      const body = answer === 200 ? { hash: `h${writes.length}` } : { error: 'disk full' };
      return new Response(JSON.stringify(body), { status: answer });
    }
    if (id === 'subjects') {
      const subjects = ['m1', 'm2'].map((s) => ({ id: s, status: 'new' }));
      const body = listAnswer === 200 ? { subjects } : { error: 'no seed' };
      return new Response(JSON.stringify(body), { status: listAnswer });
    }
    const subject = {
      id,
      photo: { disc },
      annotation: null,
      annotationHash: 'h0',
      annotationError: broken,
    };
    return new Response(JSON.stringify({ ...subject, trace: null, dust: null }));
  });
});
afterEach(() => vi.unstubAllGlobals());

async function opened() {
  const { store } = createTraceStore();
  store.dispatch(viewOpened());
  await vi.waitFor(() => expect(store.getState().subject.subject?.id).toBe('m1'));
  return store;
}

/** Makes one edit and writes it at once; resolves when the server has answered. */
async function edited(store: Awaited<ReturnType<typeof opened>>) {
  store.dispatch(doneToggled());
  store.dispatch(flushRequested());
  await vi.waitFor(() => expect(store.getState().save.outstanding).toBe(0));
}

describe('a write that fails', () => {
  it('holds the view on its galaxy until it is written', async () => {
    const store = await opened();
    answer = 500;
    store.dispatch(doneToggled());
    store.dispatch(galaxyRequested('m2'));
    await vi.waitFor(() => expect(store.getState().save.failed?.message).toBe('disk full'));
    store.dispatch(galaxyRequested('m2'));
    expect(store.getState().list.activeId).toBe('m1');

    answer = 200;
    store.dispatch(retryRequested());
    await vi.waitFor(() => expect(store.getState().save.failed).toBeNull());
    store.dispatch(galaxyRequested('m2'));
    expect(store.getState().list.activeId).toBe('m2');
  });

  it('is not forgotten when another galaxy is written', () => {
    const failure = { id: 'm1', annotation: null, conflict: false, message: 'disk full' };
    const state = [saveFailed(failure), saveWritten({ id: 'm2', hash: 'h1' })].reduce(
      saveSlice.reducer,
      saveSlice.getInitialState(),
    );
    expect(state.failed).toEqual(failure);
  });

  it('sends the hash of the file it loaded, then of the one it last wrote', async () => {
    const store = await opened();
    await edited(store);
    await edited(store);
    expect(writes.map((w) => w.base)).toEqual(['h0', 'h1']);
  });

  it('overwrites a file changed elsewhere only when told to', async () => {
    const store = await opened();
    answer = 409;
    await edited(store);
    expect(store.getState().save.failed?.conflict).toBe(true);
    answer = 200;
    store.dispatch(retryRequested());
    await vi.waitFor(() => expect(store.getState().save.failed).toBeNull());
    expect(writes.at(-1)!.base).toBe('*');
  });

  it('drops the change and loads the file again when told to', async () => {
    const store = await opened();
    answer = 409;
    await edited(store);
    store.dispatch(reloadRequested());
    await vi.waitFor(() => expect(store.getState().subject.subject?.id).toBe('m1'));
    expect(store.getState().save.failed).toBeNull();
    expect(store.getState().document.history.now.done).toBeUndefined();
    expect(writes).toHaveLength(1);
  });
});

it('reports a galaxy list that cannot be read', async () => {
  listAnswer = 500;
  const { store } = createTraceStore();
  store.dispatch(viewOpened());
  await vi.waitFor(() => expect(store.getState().list.error).toBe('no seed'));
});

it('does not open a galaxy whose file cannot be read', async () => {
  broken = 'bad JSON';
  const { store } = createTraceStore();
  store.dispatch(viewOpened());
  await vi.waitFor(() => expect(store.getState().subject.error).toMatch(/m1\.json.*bad JSON/));
  expect(store.getState().subject.subject).toBeNull();
});
