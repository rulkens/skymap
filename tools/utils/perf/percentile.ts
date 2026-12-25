import { quantileOf } from '../math/quantileOf';

/**
 * The value at percentile `p` (0–100), interpolated between samples rather than nearest-rank: over
 * a few dozen GPU frame times a p95 must not jump as one frame arrives.
 */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) {
    throw new Error('percentile: cannot take a percentile of an empty array');
  }
  return quantileOf(values, p / 100);
}
