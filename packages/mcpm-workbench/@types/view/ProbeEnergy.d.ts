/**
 * ProbeEnergy — what Viewport's `?probe`-only `__mcpmProbeEnergy` getter returns to
 * probeGpuErrors.ts's energy smoke test: the step count and the latest histogram sample.
 */
export type ProbeEnergy = {
  readonly stepCount: number;
  readonly sampleStep: number | undefined;
  readonly meanLogTraceAtPoints: number;
};
