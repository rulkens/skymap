import type { GalaxyCurve } from './GalaxyCurve';

/** An arm, spur, filament or bar lane of a Galaxy. */
export type GalaxyArmCurve = Omit<GalaxyCurve, 'parent'> & {
  /** Unique among one galaxy's curves. */
  readonly id: string;
  /** The `id` of the curve a spur leaves (its node 0 lies on it), or null. */
  readonly parent: string | null;
  /** On a copied arm: the `id` of the curve whose light and dust it borrows. */
  readonly look: string | null;
};
