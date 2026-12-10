/** One frozen step's place in its trace-decay window (frozenTraceStep). */
export type FrozenTraceStep = {
  /** The step's index in its window: propagate divides its trace adds by d^traceWindowStep. */
  readonly traceWindowStep: number;
  /** True when the step closes the window, decaying the trace by d^(traceWindowStep + 1). */
  readonly decays: boolean;
  /** Decays still owed after this step, which a flush applies as d^deferredDecays. */
  readonly deferredDecays: number;
};
