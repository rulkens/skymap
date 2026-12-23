// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  curveDrawn,
  doneToggled,
  undone,
} from '../../../../tools/famous-curator/ui/state/document/documentSlice';
import {
  galaxyRequested,
  viewClosed,
  viewOpened,
} from '../../../../tools/famous-curator/ui/state/list/listSlice';
import {
  curvePicked,
  selectionChanged,
} from '../../../../tools/famous-curator/ui/state/selection/selectionSlice';
import { createTraceStore } from '../../../../tools/famous-curator/ui/store/createTraceStore';
import { traceStoreWith } from './traceStoreWith';

vi.mock('../../../../tools/famous-curator/ui/trace/utils/loadTraceImages', () => ({
  loadTraceImages: async () => ({ width: 100, height: 100, photoUrl: 'blob:x' }),
}));

const disc = { centerPx: [50, 50], radiusPx: 40, paDeg: 0, axisRatio: 1 };
const requests: string[] = [];

beforeEach(() => {
  requests.length = 0;
  localStorage.clear();
  URL.revokeObjectURL = () => {};
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    requests.push(`${init?.method ?? 'GET'} ${url}`);
    const id = url.split('/').at(-1)!;
    const body =
      id === 'subjects'
        ? { subjects: ['m1', 'm2'].map((s) => ({ id: s, status: 'new' })) }
        : { id, photo: { disc }, trace: null, annotation: null, dust: null };
    return new Response(JSON.stringify(body));
  });
});
afterEach(() => vi.unstubAllGlobals());

/** A store with the first galaxy loaded through the sagas. */
async function opened() {
  const { store } = createTraceStore();
  store.dispatch(viewOpened());
  await vi.waitFor(() => expect(store.getState().subject.subject?.id).toBe('m1'));
  return store;
}

const writes = () => requests.filter((r) => !r.startsWith('GET'));

const curve = (id: string, angle: number) => ({
  id,
  look: null,
  kind: 'arm' as const,
  parent: null,
  significance: 1,
  nodes: [angle, angle + 0.2].map((a) => ({
    angle: a,
    radius: 0.5,
    width: 0.05,
    contrast: 0.5,
  })),
});

describe('trace view sagas', () => {
  it('saves nothing on a load', async () => {
    const store = await opened();
    store.dispatch(viewClosed());
    expect(writes()).toEqual([]);
  });

  it('writes a waiting change before the next galaxy is read', async () => {
    const store = await opened();
    store.dispatch(doneToggled());
    store.dispatch(galaxyRequested('m2'));
    await vi.waitFor(() => expect(store.getState().subject.subject?.id).toBe('m2'));
    expect(requests.slice(-2)).toEqual([
      'PUT /api/trace/annotation/m1',
      'GET /api/trace/subjects/m2',
    ]);
  });

  it('holds the write while changes keep coming', async () => {
    const store = await opened();
    store.dispatch(doneToggled());
    store.dispatch(doneToggled());
    store.dispatch(doneToggled());
    expect(writes()).toEqual([]);
    await vi.waitFor(() => expect(writes()).toHaveLength(1), { timeout: 2000 });
  });

  it('writes a waiting change at once on leaving', async () => {
    const store = await opened();
    store.dispatch(doneToggled());
    store.dispatch(viewClosed());
    expect(writes()).toEqual(['PUT /api/trace/annotation/m1']);
  });

  it('keeps the held curve selected when a join removes an earlier one', () => {
    const store = traceStoreWith([curve('arm-1', 0), curve('arm-2', 0.4)]);
    store.dispatch(selectionChanged({ curve: 1, pending: 'join' }));
    store.dispatch(curvePicked(0));
    expect(store.getState().document.history.now.arms!.map((c) => c.id)).toEqual(['arm-2']);
    expect(store.getState().selection.curve).toBe(0);
  });

  it('makes the second curve picked the parent of the held one', () => {
    const store = traceStoreWith([curve('arm-1', 0), curve('arm-2', 0.4)]);
    store.dispatch(selectionChanged({ curve: 1, pending: 'parent' }));
    store.dispatch(curvePicked(0));
    expect(store.getState().document.history.now.arms![1]!.parent).toBe('arm-1');
    expect(store.getState().selection).toMatchObject({ curve: 1, pending: null });
  });

  it('survives undoing the arm a join is waiting on, and still saves', async () => {
    const store = await opened();
    const points = [0, 0.4].map((angle) => ({ angle, radius: 0.5 }));
    store.dispatch(curveDrawn(points));
    store.dispatch(curveDrawn(points.map((p) => ({ ...p, angle: p.angle + 1 }))));
    store.dispatch(selectionChanged({ curve: 1, pending: 'join' }));
    store.dispatch(undone());
    expect(store.getState().selection).toMatchObject({ curve: null, pending: null });
    // What a stale selection would have asked for.
    store.dispatch(selectionChanged({ curve: 1, pending: 'join' }));
    store.dispatch(curvePicked(0));
    store.dispatch(viewClosed());
    expect(writes()).toEqual(['PUT /api/trace/annotation/m1']);
  });
});
