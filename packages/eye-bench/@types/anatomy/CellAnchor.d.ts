import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** A point a cell label's leader may end on, in the cell file's µm: a vertex of the part with its
 * outward normal, or the centre of a small blob, seen from any side. It names the part it lies on
 * (its Model toggle) and how big the thing it names is. */
export type CellAnchor = {
  readonly at: Vec3;
  readonly normal: Vec3;
  /** A blob's centre: no side turns away from the camera (`visibleAnchorsOf`). */
  readonly anySide?: true;
  readonly partId: string;
  /** The named thing's bounding radius about its centroid, µm: the size rule's measure. */
  readonly radiusUm: number;
  /** A sight line's hit on its own part this close before the anchor is the thing's own surface, µm. */
  readonly gapUm: number;
};
