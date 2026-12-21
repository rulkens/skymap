import type { BodyPickRenderer } from '../@types/BodyPickRenderer';

/** Reset the slot cursors for a fresh submit; the submit owner calls it once, before recording any pass. */
export function beginBodyPickSubmit(pick: BodyPickRenderer): void {
  pick.resources.sphereCursor[0] = 0;
  pick.resources.pointCursor[0] = 0;
}
