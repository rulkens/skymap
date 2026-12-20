import { describe, expect, it, vi } from 'vitest';

import { lazyCompile } from '../../../../../../packages/shared/src/services/gpu/pipelines/lazyCompile';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('lazyCompile', () => {
  it('builds once, on first get, and is pending until it resolves', async () => {
    const build = vi.fn(() => Promise.resolve('pipelines'));
    const lazy = lazyCompile('t', build);
    expect(build).not.toHaveBeenCalled();
    expect(lazy.pending).toBe(false);

    expect(lazy.get()).toBeNull();
    expect(lazy.get()).toBeNull();
    expect(lazy.pending).toBe(true);
    await flush();

    expect(lazy.get()).toBe('pipelines');
    expect(lazy.pending).toBe(false);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('logs a failure once and never retries', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const build = vi.fn(() => Promise.reject(new Error('bad wgsl')));
    const lazy = lazyCompile('t', build);
    lazy.get();
    await flush();

    expect(lazy.get()).toBeNull();
    expect(lazy.pending).toBe(false);
    expect(build).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
