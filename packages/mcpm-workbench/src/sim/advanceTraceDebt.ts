import type { TraceDebtStep } from '../../@types/sim/TraceDebtStep';
import { traceScale } from './traceScale';

/** The next step under the lazy trace decay, given the decays owed before it and their cap. */
export function advanceTraceDebt(owedDecays: number, maxOwed: number): TraceDebtStep {
  const owedAfter = owedDecays + 1;
  return { addScale: traceScale(owedDecays), owedAfter, flushes: owedAfter >= maxOwed };
}
