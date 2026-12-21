import type { LazyCompile } from '../../../@types/rendering/pipelines/LazyCompile';

/**
 * Compile pipelines the boot pose never draws on first use, off the main thread.
 * `wake` (the scheduler's requestRender) runs when the build lands: the frame that
 * started it has already planned, and a render-on-demand loop may be asleep by then.
 * A failure logs once and is never retried: a WGSL or descriptor error fails the
 * same way every time, so retrying per frame would recompile in a loop.
 */
export function lazyCompile<T>(
  label: string,
  build: () => Promise<T>,
  wake: () => void,
): LazyCompile<T> {
  let value: T | null = null;
  let started = false;
  let pending = false;
  return {
    get() {
      if (!started) {
        started = true;
        pending = true;
        build()
          .then(
            (v) => {
              value = v;
              pending = false;
              wake();
            },
            (error: unknown) => {
              pending = false;
              console.error(`[${label}] pipeline compile failed`, error);
            },
          )
          // A throwing `wake` must not surface as an unhandled rejection.
          .catch((error: unknown) => console.error(`[${label}] wake failed`, error));
      }
      return value;
    },
    get pending() {
      return pending;
    },
  };
}
