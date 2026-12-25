import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';

export type DiskDragState = {
  handle: DiskHandle | 'create';
  /** Nucleus position when handle='create', captured at pointerdown. */
  createCenter?: Vec2;
};
