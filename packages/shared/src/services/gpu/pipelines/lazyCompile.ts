import type { LazyCompile } from '../../../@types/rendering/pipelines/LazyCompile';

/**
 * Compile pipelines the boot pose never draws on first use, off the main thread.
 * No wake: the build's pipelines count in `compilesInFlight`, which keeps the loop
 * ticking and the scene unsettled until they land.
 * A failure logs once and is never retried: a WGSL or descriptor error fails the
 * same way every time, so retrying per frame would recompile in a loop.
 */
export function lazyCompile<T>(label: string, build: () => Promise<T>): LazyCompile<T> {
  let value: T | null = null;
  let started = false;
  return {
    get() {
      if (!started) {
        started = true;
        build().then(
          (v) => {
            value = v;
          },
          (error: unknown) => console.error(`[${label}] pipeline compile failed`, error),
        );
      }
      return value;
    },
  };
}
