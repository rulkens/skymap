/**
 * The sagas against a real store: the load saga turns a mounted viewport into ready or error, the
 * environment saga loads a light choice on demand, and the URL saga writes the state back to the
 * address bar once a drag settles, not per move.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { URL_SYNC_DEBOUNCE_MS } from '../../../src/data/eyeBench.constants';

import { viewportMounted } from '../../../src/state/load/viewportMounted';
import { orbitBy, setParam } from '../../../src/state/params/paramsSlice';
import { createEyeBenchStore } from '../../../src/store/createEyeBenchStore';
import { initialAppState } from '../../../src/store/initialAppState';

const VIEWPORT: [number, number] = [1600, 900];
const loadEyeBenchGpu = vi.hoisted(() => vi.fn());
vi.mock('../../../src/render/loadEyeBenchGpu', () => ({ loadEyeBenchGpu }));
vi.mock('../../../../shared/src/services/loading/dataManifest', () => ({
  loadDataManifest: () => Promise.resolve(),
  resolveDataPath: (path: string) => path,
}));
const loadEyeEnvironment = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/layers/eye/globe/load/loadEyeEnvironment', () => ({
  loadEyeEnvironment,
}));

const resources = (canvas: unknown): EyeBenchResources => ({
  canvas: canvas as HTMLCanvasElement | null,
  gpu: null,
  cells: { cell: null, chain: null },
  environment: null,
  frameWaiters: [],
});

describe('watchLoadSaga', () => {
  it('goes ready and hands the GPU to the frame loop', async () => {
    const gpu = { marker: 'gpu' };
    loadEyeBenchGpu.mockResolvedValue(gpu);
    const bag = resources({});
    const store = createEyeBenchStore(bag);
    store.dispatch(viewportMounted());
    expect(store.getState().load.status).toBe('loading');
    await vi.waitFor(() => expect(store.getState().load.status).toBe('ready'));
    expect(bag.gpu).toBe(gpu);
  });

  it('reports a failed load as the page error instead of throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    loadEyeBenchGpu.mockRejectedValue(new Error('eye bench: model is missing'));
    const store = createEyeBenchStore(resources({}), initialAppState('?cells=0'));
    store.dispatch(viewportMounted());
    await vi.waitFor(() => expect(store.getState().load.status).toBe('error'));
    expect(store.getState().load.error).toBe('eye bench: model is missing');
  });
});

describe('watchEnvironmentSaga', () => {
  it('loads the chosen environment only, and the windows clear it', async () => {
    const lebombo = { marker: 'lebombo' };
    loadEyeEnvironment.mockClear(); // the load tests above already fetched the default environment
    loadEyeEnvironment.mockResolvedValue(lebombo);
    const bag = resources(null);
    const store = createEyeBenchStore(bag);
    store.dispatch(setParam({ id: 'environment', value: 'lebombo' }));
    await vi.waitFor(() => expect(bag.environment).toBe(lebombo));
    expect(loadEyeEnvironment).toHaveBeenCalledExactlyOnceWith(
      '/data/eye/env/lebombo.json',
      '/data/eye/env/lebombo.cube.f16',
    );
    store.dispatch(setParam({ id: 'environment', value: 'analytic' }));
    await vi.waitFor(() => expect(bag.environment).toBeNull());
    expect(loadEyeEnvironment).toHaveBeenCalledTimes(1);
  });
});

describe('watchCellSaga', () => {
  afterEach(() => vi.unstubAllGlobals());
  // A link once the eye's GPU is up, with every fetch answering `response`.
  const open = async (search: string, id: 'cell' | 'chain', response: Response) => {
    loadEyeBenchGpu.mockResolvedValue({ device: {} });
    const fetch = vi.fn(() => Promise.resolve(response));
    vi.stubGlobal('fetch', fetch);
    const bag = resources({});
    const store = createEyeBenchStore(bag, initialAppState(search));
    store.dispatch(viewportMounted());
    await vi.waitFor(() =>
      expect(['idle', 'loading']).not.toContain(store.getState().cell[id].status),
    );
    return { store, bag, fetch };
  };
  const openCell = (response: Response) => open('?scene=cell', 'cell', response);

  it('is missing, not an error, in a checkout without the local-only bake', async () => {
    const { store, bag } = await openCell(new Response(null, { status: 404 }));
    expect(store.getState().cell.cell.status).toBe('missing');
    expect(bag.cells.cell).toBeNull();
  });

  it('is missing where the dev server answers the unknown path with its page', async () => {
    const page = new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
    const { store } = await openCell(page);
    expect(store.getState().cell.cell.status).toBe('missing');
  });

  it('reports a file that is no GLB as an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bytes = new Response(new Uint8Array(16), {
      headers: { 'content-type': 'model/gltf-binary' },
    });
    const { store } = await openCell(bytes);
    expect(store.getState().cell.cell.status).toBe('error');
    expect(store.getState().cell.cell.error).toBe('parseCellGlb: not a GLB');
  });

  it('fetches only the chain, and only once Cells is on, in the eye', async () => {
    const { store, bag, fetch } = await open(
      '?cells=1',
      'chain',
      new Response(null, { status: 404 }),
    );
    expect(store.getState().cell).toEqual({
      cell: { status: 'idle', error: null },
      chain: { status: 'missing', error: null },
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/data/eye/cells/ganglion-chain.glb');
    expect(bag.cells.chain).toBeNull();
  });

  it('fetches nothing while the eye is shown with its cells off', async () => {
    loadEyeBenchGpu.mockResolvedValue({ device: {} });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const store = createEyeBenchStore(resources({}), initialAppState('?cells=0'));
    store.dispatch(viewportMounted());
    await vi.waitFor(() => expect(store.getState().load.status).toBe('ready'));
    expect(fetch).not.toHaveBeenCalled();
    expect(store.getState().cell.chain.status).toBe('idle');
  });
});

describe('watchUrlSyncSaga', () => {
  const replaceState = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { history: { replaceState }, location: { hash: '#' } });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    replaceState.mockClear();
  });

  it('writes once after a burst of gestures, with the final state', async () => {
    const store = createEyeBenchStore(resources(null), initialAppState('?yaw=10&ui=0'));
    store.dispatch(orbitBy({ dxPx: 10, dyPx: 0, viewportPx: VIEWPORT }));
    store.dispatch(orbitBy({ dxPx: 10, dyPx: 0, viewportPx: VIEWPORT }));
    store.dispatch(setParam({ id: 'pupilRadiusMm', value: 3 }));
    expect(replaceState).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(URL_SYNC_DEBOUNCE_MS);
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(replaceState).toHaveBeenCalledWith(null, '', '?pupil=3&yaw=4.27&ui=0#');
  });
});
