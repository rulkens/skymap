import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';

/** A curve's mean node width, disc radii. */
export function meanWidth(curve: GalaxyArmCurve): number {
  return curve.nodes.reduce((sum, n) => sum + n.width, 0) / curve.nodes.length;
}
