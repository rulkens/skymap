import type { GalaxyOutline } from '../../../../@types/galaxy/GalaxyOutline';
import { wrapRad } from '../../../../utils/math/wrapRad';

/** The same outline with `a` the longer half-axis. */
export function normaliseOutline(outline: GalaxyOutline): GalaxyOutline {
  const { a, b, angle } = outline;
  return a >= b ? outline : { a: b, b: a, angle: wrapRad(angle + Math.PI / 2) };
}
