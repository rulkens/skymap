import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';

/** Inverse of `discToPhoto`. */
export function photoToDisc(
  disc: DiscGeometry,
  alignment: DiscAlignment,
  px: number,
  py: number,
): [number, number] {
  const pa = (disc.paDeg * Math.PI) / 180;
  const dx = (px - disc.centerPx[0]) / disc.radiusPx;
  const dy = (py - disc.centerPx[1]) / disc.radiusPx;
  const u = (dx * Math.cos(pa) + dy * Math.sin(pa)) / alignment.scale;
  const v = (dy * Math.cos(pa) - dx * Math.sin(pa)) / disc.axisRatio / alignment.scale;
  const turn = (alignment.rotationDeg * Math.PI) / 180;
  return [u * Math.cos(turn) + v * Math.sin(turn), v * Math.cos(turn) - u * Math.sin(turn)];
}
