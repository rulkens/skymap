import { useRef } from 'react';

/** The value as it was before the stroke in hand, so what shows it need not render during a drag. */
export function useHeld<T>(value: T, holding: boolean): T {
  const held = useRef(value);
  if (!holding) held.current = value;
  return held.current;
}
