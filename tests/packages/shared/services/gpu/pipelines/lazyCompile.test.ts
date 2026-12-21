import { describe, expect, it, vi } from 'vitest';

import { lazyCompile } from '../../../../../../packages/shared/src/services/gpu/pipelines/lazyCompile';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('lazyCompile', () => {
  it('builds once, on first get, is pending until it resolves, then wakes the loop', async () => {
    const build = vi.fn(() => Promise.resolve('pipelines'));
    const wake = vi.fn();
    const lazy = lazyCompile('t', build, wake);
    expect(build).not.toHaveBeenCalled();
    expect(lazy.pending).toBe(false);

    expect(lazy.get()).toBeNull();
    expect(lazy.get()).toBeNull();
    expect(lazy.pending).toBe(true);
    expect(wake).not.toHaveBeenCalled();
    await flush();

    expect(wake).toHaveBeenCalledTimes(1);
    expect(lazy.get()).toBe('pipelines');
    expect(lazy.pending).toBe(false);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('logs a failure once and never retries', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const build = vi.fn(() => Promise.reject(new Error('bad wgsl')));
    const lazy = lazyCompile('t', build, () => {});
    lazy.get();
    await flush();

    expect(lazy.get()).toBeNull();
    expect(lazy.pending).toBe(false);
    expect(build).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('logs a throwing wake instead of leaving an unhandled rejection', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const lazy = lazyCompile(
      't',
      () => Promise.resolve('p'),
      () => {
        throw new Error('wake boom');
      },
    );
    lazy.get();
    await flush();

    expect(lazy.get()).toBe('p');
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
