/** stepsPerSecondOf — the mean step rate over a run of step timestamps (ms); 0 below two. */
export function stepsPerSecondOf(stepTimesMs: readonly number[]): number {
  const first = stepTimesMs[0];
  const last = stepTimesMs[stepTimesMs.length - 1];
  if (first === undefined || last === undefined || last <= first) return 0;
  return ((stepTimesMs.length - 1) * 1000) / (last - first);
}
