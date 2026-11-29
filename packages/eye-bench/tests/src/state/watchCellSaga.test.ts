/**
 * An optional load that fails (the neighbour cells) leaves the cell that drew fine `ready`, where
 * a failed cell file itself ends `error`.
 */
import { describe, expect, it, vi } from 'vitest';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { loadSucceeded } from '../../../src/state/load/loadSlice';
import { createEyeBenchStore } from '../../../src/store/createEyeBenchStore';

const mocks = vi.hoisted(() => ({
  parseCellGlb: vi.fn(),
  setNeighbours: vi.fn(),
}));

vi.mock('../../../src/render/loadEyeBenchGpu', () => ({ loadEyeBenchGpu: vi.fn() }));
vi.mock('../../../../shared/src/services/loading/dataManifest', () => ({
  loadDataManifest: () => Promise.resolve(),
  resolveDataPath: (path: string) => path,
}));
vi.mock('../../../../../src/layers/retinalCells/chain/load/fetchCellGlb', () => ({
  fetchCellGlb: () => Promise.resolve(new Uint8Array(1)),
}));
vi.mock('../../../../../src/layers/retinalCells/chain/load/parseCellGlb', () => ({
  parseCellGlb: mocks.parseCellGlb,
}));
vi.mock('../../../../../src/layers/retinalCells/chain/load/parseCellSynapses', () => ({
  parseCellSynapses: vi.fn(),
}));
vi.mock('../../../../../src/layers/retinalCells/chain/render/createCellRenderer', () => ({
  createCellRenderer: () => ({ setNeighbours: mocks.setNeighbours }),
}));
vi.mock('../../../src/anatomy/utils/buildCellLabelSet', () => ({ buildCellLabelSet: vi.fn() }));

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function runCell() {
  const resources = {
    canvas: null,
    gpu: { device: {}, labels: { setCell: vi.fn() } },
    cells: { chain: null },
    environment: null,
    frameWaiters: [],
  } as unknown as EyeBenchResources;
  const store = createEyeBenchStore(resources);
  store.dispatch(loadSucceeded());
  await settle();
  return store.getState().cell.chain;
}

describe('watchCellSaga', () => {
  it('keeps a drawn cell ready when its neighbours fail to load', async () => {
    mocks.parseCellGlb.mockReset();
    mocks.parseCellGlb.mockReturnValueOnce({}).mockImplementationOnce(() => {
      throw new Error('bad neighbours');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect((await runCell()).status).toBe('ready');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('ends error when the cell file itself fails to parse', async () => {
    mocks.parseCellGlb.mockReset();
    mocks.parseCellGlb.mockImplementation(() => {
      throw new Error('bad cell');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await runCell()).toEqual({ status: 'error', error: 'bad cell' });
    error.mockRestore();
  });
});
