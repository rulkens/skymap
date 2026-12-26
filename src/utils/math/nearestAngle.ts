/** `angle` moved by whole turns to within half a turn of `near`, radians. */
export function nearestAngle(angle: number, near: number): number {
  return angle - 2 * Math.PI * Math.round((angle - near) / (2 * Math.PI));
}
