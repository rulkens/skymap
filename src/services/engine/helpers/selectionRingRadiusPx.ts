/**
 * selectionRingRadiusPx — on-screen radius (pixels) of the selection halo for
 * a target of physical radius `radiusMpc` viewed from `camDistMpc`. Halo only:
 * the Milky-Way pick target sizes itself in `milkyWay/pick/vertex.wesl`.
 *
 * Mirrors points/vertexBody.wesl's apparent-size billboard:
 *
 *   apparentPxRadius = (radiusMpc / max(camDistMpc, 0.001)) * pxPerRad
 *   sizePx           = max(pointSizePx, apparentPxRadius * 0.5)
 *   ringRadiusPx     = sizePx * RING_SIZE_SCALE
 *
 * Net, the ring is 3 x the radius given; `pointSizePx * RING_SIZE_SCALE` is its floor.
 *
 * `radiusMpc` convention: a galaxy passes its drawn radius (`placedGalaxyRow`), the
 * Milky Way `MILKY_WAY_DISC_RADIUS_KPC / 1000`.
 */

const RING_SIZE_SCALE = 6;

export function selectionRingRadiusPx(
  radiusMpc: number,
  camDistMpc: number,
  pxPerRad: number,
  pointSizePx: number,
): number {
  const safeDist = Math.max(camDistMpc, 0.001);
  const apparentPxRadius = (radiusMpc / safeDist) * pxPerRad;
  const sizePx = Math.max(pointSizePx, apparentPxRadius * 0.5);
  return sizePx * RING_SIZE_SCALE;
}
