import type { FrozenTraceStep } from '../../@types/sim/FrozenTraceStep';

/** The next frozen step, given the decays owed before it and the window length. */
export function frozenTraceStep(deferredDecays: number, window: number): FrozenTraceStep {
  const decays = deferredDecays + 1 === window;
  return {
    traceWindowStep: deferredDecays,
    decays,
    deferredDecays: decays ? 0 : deferredDecays + 1,
  };
}
