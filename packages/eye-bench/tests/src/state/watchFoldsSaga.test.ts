/**
 * The panel's folds against a real store: defaults when nothing is saved, saved flags restored
 * before anything renders, every fold written back, and storage that throws changes nothing else.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { FOLDS_STORAGE_KEY } from '../../../src/data/foldsStorageKey.constant';
import { PARAM_SECTIONS } from '../../../src/params/data/paramSections.constant';
import { foldToggled } from '../../../src/state/folds/foldsSlice';
import { createEyeBenchStore } from '../../../src/store/createEyeBenchStore';
import { foldKeyOf } from '../../../src/utils/folds/foldKeyOf';
import { groupsOf } from '../../../src/utils/params/groupsOf';

vi.mock('../../../src/render/loadEyeBenchGpu', () => ({ loadEyeBenchGpu: vi.fn() }));
vi.mock('../../../../shared/src/services/loading/dataManifest', () => ({
  loadDataManifest: () => Promise.resolve(),
  resolveDataPath: (path: string) => path,
}));
vi.mock('../../../../../src/layers/eye/globe/load/loadEyeEnvironment', () => ({
  loadEyeEnvironment: vi.fn(),
}));

const resources = (): EyeBenchResources => ({
  canvas: null,
  gpu: null,
  cells: { cell: null, chain: null },
  environment: null,
  frameWaiters: [],
});

function stubStorage(saved: string | null) {
  const storage = { getItem: () => saved, setItem: vi.fn<(key: string, value: string) => void>() };
  vi.stubGlobal('localStorage', storage);
  return storage;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('watchFoldsSaga', () => {
  it('opens every section not marked folded and only its first group when nothing is saved', () => {
    stubStorage(null);
    const { open } = createEyeBenchStore(resources()).getState().folds;
    for (const { name: section, folded } of PARAM_SECTIONS) {
      expect(open[foldKeyOf(section)]).toBe(!folded);
      groupsOf(section).forEach((group, i) => {
        expect(open[foldKeyOf(section, group)]).toBe(i === 0);
      });
    }
  });

  it('restores the saved flags at start and keeps the defaults for the rest', () => {
    stubStorage(JSON.stringify({ Eye: false, Cut: 'no', Passes: false }));
    const { open } = createEyeBenchStore(resources()).getState().folds;
    expect(open.Eye).toBe(false);
    expect(open.Passes).toBe(false);
    expect(open.Cut).toBe(true);
  });

  it('writes the flags on every fold', () => {
    const storage = stubStorage(null);
    const store = createEyeBenchStore(resources());
    store.dispatch(foldToggled('Cut'));
    expect(storage.setItem).toHaveBeenCalledOnce();
    const [key, json] = storage.setItem.mock.calls[0]!;
    expect(key).toBe(FOLDS_STORAGE_KEY);
    expect(JSON.parse(json)).toEqual(store.getState().folds.open);
    expect(store.getState().folds.open.Cut).toBe(false);
  });

  it('keeps working on the defaults when storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    const store = createEyeBenchStore(resources());
    expect(store.getState().folds.open.Eye).toBe(true);
    store.dispatch(foldToggled('Eye'));
    expect(store.getState().folds.open.Eye).toBe(false);
  });
});
