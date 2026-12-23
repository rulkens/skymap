import type { LogisticWeights } from '../../../@types/matcher/LogisticWeights';

/** Softmax over the rows; a single row is read as a yes-or-no logistic and gives [p]. */
export function classProbabilities(
  features: readonly number[],
  { mean, scale, rows }: LogisticWeights,
): number[] {
  const scores = rows.map(([bias, ...weights]) =>
    weights.reduce(
      (sum, w, i) =>
        sum + (Number.isNaN(features[i]) ? 0 : w * ((features[i]! - mean[i]!) / scale[i]!)),
      bias!,
    ),
  );
  if (scores.length === 1) return [1 / (1 + Math.exp(-scores[0]!))];
  const top = Math.max(...scores);
  const odds = scores.map((s) => Math.exp(s - top));
  const total = odds.reduce((a, b) => a + b, 0);
  return odds.map((v) => v / total);
}
