/** One step's effect on the trace's owed decay (advanceTraceDebt). */
export type TraceDebtStep = {
  /** What the step's trace adds are multiplied by: traceScale of the decays owed before it. */
  readonly addScale: number;
  /** Decays owed once the step has run. */
  readonly owedAfter: number;
  /** True when `owedAfter` reaches the cap, so the harness flushes right after the step. */
  readonly flushes: boolean;
};
