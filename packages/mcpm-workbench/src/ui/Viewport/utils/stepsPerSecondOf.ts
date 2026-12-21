/**
 * stepsPerSecondOf — the steps completed in the `windowMs` up to the last step timestamp (ms), per
 * second; until the series spans the window, the mean over the span it has. 0 below two.
 * Counting over a fixed time, not a fixed step count, keeps the stalls between steps (a redraw,
 * a trace flush) in the average however fast the bursts between them run.
 */
export function stepsPerSecondOf(stepTimesMs: readonly number[], windowMs: number): number {
  const first = stepTimesMs[0];
  const last = stepTimesMs.at(-1);
  if (first === undefined || last === undefined || last <= first) return 0;
  const spanMs = Math.min(windowMs, last - first);
  const stepsInSpan = stepTimesMs.filter((t) => t > last - spanMs).length;
  return (stepsInSpan * 1000) / spanMs;
}
