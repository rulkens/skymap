import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';

/** The unit direction at polar angle `polarRad` from the optical axis (+z) and azimuth `azimuthRad` from +x toward +y. */
export function directionFromPolar(polarRad: number, azimuthRad: number): Vec3 {
  return [
    Math.sin(polarRad) * Math.cos(azimuthRad),
    Math.sin(polarRad) * Math.sin(azimuthRad),
    Math.cos(polarRad),
  ];
}
