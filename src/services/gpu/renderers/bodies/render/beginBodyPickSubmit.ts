import type { BodyPickRenderer } from '../@types/BodyPickRenderer';
import { bodyPickCursors } from '../utils/bodyPickCursors';

/** Reset the slot cursors for a fresh submit; the submit owner calls it once, before recording any pass. */
export function beginBodyPickSubmit(pick: BodyPickRenderer): void {
  bodyPickCursors.set(pick.resources.sphereUniforms, { sphere: 0, point: 0 });
}
