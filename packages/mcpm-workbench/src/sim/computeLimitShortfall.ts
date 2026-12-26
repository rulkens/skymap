import type { LimitShortfall } from '../../@types/sim/LimitShortfall';

/** The first of `needs` this device's `limits` fall short of, or null when all are met. */
export function computeLimitShortfall<K extends keyof GPUSupportedLimits>(
  limits: Pick<GPUSupportedLimits, NoInfer<K>>,
  needs: Readonly<Record<K, number>>,
): LimitShortfall | null {
  for (const limit of Object.keys(needs) as K[]) {
    const available = Number(limits[limit]);
    if (available < needs[limit]) return { limit, needed: needs[limit], available };
  }
  return null;
}
