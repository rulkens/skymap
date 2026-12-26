import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import { nearestAngle } from '../../../../../src/utils/math/nearestAngle';

/** The disc plane itself, `extent` radii from the centre to each edge. */
export function faceOnFrame(size: number, extent: number): PanelFrame {
  const half = size / 2;
  const unit = half / extent;
  return {
    width: size,
    height: size,
    wrap: null,
    toPanel: (angle, radius) => [
      half + unit * radius * Math.cos(angle),
      half + unit * radius * Math.sin(angle),
    ],
    fromPanel: (px, py, near) => ({
      angle: nearestAngle(Math.atan2(py - half, px - half), near),
      radius: Math.hypot(px - half, py - half) / unit,
    }),
  };
}
