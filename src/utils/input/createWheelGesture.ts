const IDLE_MS = 200;

/**
 * What one scroll gesture acts on, decided by its first wheel event and held until the wheel has
 * been still: a zoom that slides under a point stays a zoom, and momentum from a width scroll does
 * not turn into one. A pinch always zooms. `null` is the zoom.
 */
export function createWheelGesture<T>(onEnd: (held: T) => void) {
  let held: { on: T | null } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = (): void => {
    clearTimeout(timer);
    const was = held?.on;
    held = null;
    if (was != null) onEnd(was);
  };

  const step = (pinch: boolean, under: T | null): T | null => {
    if (pinch) stop();
    held ??= { on: pinch ? null : under };
    clearTimeout(timer);
    timer = setTimeout(stop, IDLE_MS);
    return held.on;
  };

  return { step, stop };
}
