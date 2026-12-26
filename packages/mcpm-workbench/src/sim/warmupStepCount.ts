import { MAX_WARMUP_STEPS } from './maxWarmupSteps.constant';
import { WARMUP_TOLERANCE } from './warmupTolerance.constant';

/**
 * warmupStepCount — deposit-only steps after which the frozen field is converged: the
 * residual after n steps is persistence^n, so n = ceil(ln tolerance / ln persistence).
 * persistence <= 0 forgets the grid in one step; >= 1 never converges, so it and any
 * count past the cap clamp to MAX_WARMUP_STEPS.
 */
export function warmupStepCount(persistence: number): number {
  if (persistence <= 0) return 1;
  if (persistence >= 1) return MAX_WARMUP_STEPS;
  const steps = Math.ceil(Math.log(WARMUP_TOLERANCE) / Math.log(persistence));
  return Math.min(MAX_WARMUP_STEPS, Math.max(1, steps));
}
