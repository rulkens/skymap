import { useCallback, useRef } from 'react';

/** One identity for the component's life, calling the latest closure: lets `memo` hold. */
export function useStableCallback<A extends unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => R {
  const latest = useRef(fn);
  latest.current = fn;
  return useCallback((...args: A) => latest.current(...args), []);
}
