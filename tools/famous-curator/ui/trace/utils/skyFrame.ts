import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import { nearestAngle } from '../../../../../src/utils/math/nearestAngle';
import { discToPhoto } from './discToPhoto';
import { photoToDisc } from './photoToDisc';

/** The photo as taken: panel pixels are image pixels. */
export function skyFrame(
  disc: DiscGeometry,
  alignment: DiscAlignment,
  width: number,
  height: number,
): PanelFrame {
  return {
    width,
    height,
    wrap: null,
    toPanel: (angle, radius) =>
      discToPhoto(disc, alignment, radius * Math.cos(angle), radius * Math.sin(angle)),
    fromPanel: (px, py, near) => {
      const [x, y] = photoToDisc(disc, alignment, px, py);
      return { angle: nearestAngle(Math.atan2(y, x), near), radius: Math.hypot(x, y) };
    },
  };
}
