import type { BindGroupLayoutSpec } from '../../../@types/rendering/pipelines/BindGroupLayoutSpec';

/** Module-level consts only (ESLint-enforced): the layout caches key on this object's identity. */
export function bindGroupLayoutSpec(
  label: string,
  entries: readonly GPUBindGroupLayoutEntry[],
): BindGroupLayoutSpec {
  return Object.freeze({ label, entries, __brand: 'BindGroupLayoutSpec' as const });
}
