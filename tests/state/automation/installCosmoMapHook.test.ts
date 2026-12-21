// @vitest-environment jsdom
/**
 * installCosmoMapHook — the always-on base hook. Pins the properties tools rely
 * on: no URL gate, and a lazily created `ready`.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

vi.mock('../../../src/state/lifecycle/whenStablyReady', () => ({
  whenStablyReady: vi.fn(() => Promise.resolve()),
}));

import { installCosmoMapHook } from '../../../src/state/automation/installCosmoMapHook';
import { whenStablyReady } from '../../../src/state/lifecycle/whenStablyReady';
import { rootReducer } from '../../../src/store/rootReducer';
import type { CosmoMapWindow } from '../../../src/@types/automation/CosmoMapWindow';
import type { EngineHandle } from '../../../src/@types/engine/EngineHandle';

const getHook = () => (window as CosmoMapWindow).__cosmomap;
const fakeEngine = () =>
  ({ nextFrame: () => Promise.resolve(), settled: () => Promise.resolve() }) as EngineHandle;

describe('installCosmoMapHook', () => {
  beforeEach(() => {
    delete (window as CosmoMapWindow).__cosmomap;
    vi.mocked(whenStablyReady).mockClear();
  });

  it('installs without any URL flag', () => {
    vi.stubGlobal('__COSMOMAP_PROJECT_ROOT__', '/checkout');
    window.history.replaceState(null, '', '/');
    installCosmoMapHook(configureStore({ reducer: rootReducer }), fakeEngine());

    expect(getHook()?.projectRoot).toBe('/checkout');
  });

  it('ready is created on first read and then cached', () => {
    const store = configureStore({ reducer: rootReducer });
    installCosmoMapHook(store, fakeEngine());
    expect(whenStablyReady).not.toHaveBeenCalled();

    const first = getHook()!.ready;
    expect(getHook()!.ready).toBe(first);
    expect(whenStablyReady).toHaveBeenCalledTimes(1);
  });
});
