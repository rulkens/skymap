import { TRACE_DECAY } from './traceDecay.constant';

/**
 * The factor the stored trace carries over the true one while `owedDecays` steps' decay is
 * still unapplied: TRACE_DECAY^-owedDecays. Propagate multiplies its adds by it, and a
 * flush (traceFlush.wesl) divides the trace by it.
 */
export function traceScale(owedDecays: number): number {
  return TRACE_DECAY ** -owedDecays;
}
