import type { LazyCompile } from '../../../@types/rendering/pipelines/LazyCompile';

/**
 * Compile pipelines the boot pose never draws on first use, off the main thread.
 * A failure logs once and is never retried: a WGSL or descriptor error fails the
 * same way every time, so retrying per frame would recompile in a loop.
 */
export function lazyCompile<T>(label: string, build: () => Promise<T>): LazyCompile<T> {
  let value: T | null = null;
  let started = false;
  let pending = false;
  return {
    get() {
      if (!started) {
        started = true;
        pending = true;
        build().then(
          (v) => {
            value = v;
            pending = false;
          },
          (error: unknown) => {
            pending = false;
            console.error(`[${label}] pipeline compile failed`, error);
          },
        );
      }
      return value;
    },
    get pending() {
      return pending;
    },
  };
}
