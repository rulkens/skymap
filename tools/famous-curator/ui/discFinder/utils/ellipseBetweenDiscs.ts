import type { TraceEllipse } from '../../../../@types/galaxyStructure/TraceEllipse';
import { toDiscPlane } from '../../../../galaxy-renderer/src/matcher/discFinder/toDiscPlane';
import { UNTURNED } from '../../../../galaxy-renderer/src/matcher/discFinder/discFinder.constants';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import { discToPhoto } from '../../trace/utils/discToPhoto';

/** An ellipse of the disc plane of `from`, as it lies in the aligned disc plane of `to`. */
export function ellipseBetweenDiscs(
  e: TraceEllipse,
  from: DiscGeometry,
  to: DiscGeometry,
  alignment: DiscAlignment,
): TraceEllipse {
  const cos = Math.cos(e.angle);
  const sin = Math.sin(e.angle);
  const at = (u: number, v: number) =>
    discToPhoto(from, UNTURNED, e.x + u * cos - v * sin, e.y + u * sin + v * cos);
  return toDiscPlane(to, alignment, at(0, 0), at(e.a, 0), at(0, e.b));
}
