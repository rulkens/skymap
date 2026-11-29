/** A light that fails to load leaves the eye drawing under the analytic one, not the bench in error. */
import { describe, expect, it, vi } from 'vitest';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { setParam } from '../../../src/state/params/paramsSlice';
import { createEyeBenchStore } from '../../../src/store/createEyeBenchStore';

vi.mock('../../../src/render/loadEyeBenchGpu', () => ({ loadEyeBenchGpu: vi.fn() }));
vi.mock('../../../src/render/loadBenchEnvironment', () => ({
  loadBenchEnvironment: () => Promise.reject(new Error('404')),
}));

describe('watchEnvironmentSaga', () => {
  it('keeps the bench out of error when a light fails to fetch', async () => {
    const resources = {
      canvas: null,
      gpu: null,
      cells: { chain: null },
      environment: { stale: true },
      frameWaiters: [],
    } as unknown as EyeBenchResources;
    const store = createEyeBenchStore(resources);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    store.dispatch(setParam({ id: 'environment', value: 'noon_grass' }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(resources.environment).toBeNull();
    expect(store.getState().load.status).not.toBe('error');
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});
