import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';

/** The mirrored cursor, held outside React so a pointer move re-renders only the crosshairs. */
export function createCursorStore() {
  let at: TraceMark | null = null;
  const listeners = new Set<() => void>();
  return {
    get: (): TraceMark | null => at,
    set: (next: TraceMark): void => {
      at = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
