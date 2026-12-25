import type { GalaxyCurveNode } from './GalaxyCurveNode';

/** An arm, spur, filament or bar lane, traced or invented; nodes run from the inner end out. */
export type GalaxyCurve = {
  readonly kind: 'arm' | 'spur' | 'filament' | 'barLane';
  /** Index of the curve a spur leaves (its node 0 lies on it), or null. */
  readonly parent: number | null;
  /** 0..1, how likely the curve lies on a real arm, averaged over its nodes. */
  readonly significance: number;
  readonly nodes: readonly GalaxyCurveNode[];
};
