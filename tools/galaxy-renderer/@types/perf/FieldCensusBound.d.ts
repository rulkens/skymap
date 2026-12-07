import type { FieldCensusRect } from './FieldCensusRect';

/** A candidate quad for one instance at one cut: `t1` the exact axis-aligned bound of the cut ellipsoid, `t2` the oriented rectangle of its conic, both in target texels. */
export type FieldCensusBound = {
  t1: number;
  t2: number;
  culled: boolean;
  full: boolean;
  front: boolean;
  rMin: number;
  t1Rect: FieldCensusRect | null;
  obb: number[][] | null;
};
