import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import { degToRad } from '../../../../../src/utils/math/degToRad';

/**
 * Trace disc plane (x along the major axis, y down, 1 = outer radius) to image pixels: align,
 * foreshorten the minor axis by b/a, turn to the position angle, scale by the disc radius.
 */
export function discToPhoto(
  disc: DiscGeometry,
  alignment: DiscAlignment,
  x: number,
  y: number,
): [number, number] {
  const turn = degToRad(alignment.rotationDeg);
  const u = alignment.scale * (x * Math.cos(turn) - y * Math.sin(turn));
  const v = alignment.scale * (x * Math.sin(turn) + y * Math.cos(turn)) * disc.axisRatio;
  const pa = degToRad(disc.paDeg);
  return [
    disc.centerPx[0] + disc.radiusPx * (u * Math.cos(pa) - v * Math.sin(pa)),
    disc.centerPx[1] + disc.radiusPx * (u * Math.sin(pa) + v * Math.cos(pa)),
  ];
}
