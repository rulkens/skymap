import type { EyeGeometry } from '../../@types/geometry/EyeGeometry';
import { meshBounds } from './meshBounds';

/** The ora serrata's z, mm: the seam where the retina ends on the ciliary body, which the retina
 * and ciliary shaders both shade across (shaders/eye/oraSerrata.wesl). It is the retina mesh's
 * front rim, built onto the ciliary body's back rim; with no retina, that rim. */
export function oraSerrataZMm({ retina, ciliary }: EyeGeometry['surfaces']): number {
  return retina.length > 0 ? meshBounds(retina)[1][2] : meshBounds(ciliary)[0][2];
}
