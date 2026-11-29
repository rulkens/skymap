import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';

/** An anchor lying exactly on the cut plane sits where its surface meets the cut face, so it is seen
 * from either: beside the anchor itself (its surface's view) this gives its cut-face twin, with the
 * plane's normal, for a camera looking through the cut. None for the rest, or with no cut. */
export function cutFaceTwinsOf(
  anchors: readonly EyeAnchor[],
  clipPlane: EyeOpenings['clipPlane'],
): EyeAnchor[] {
  const [nx, ny, nz, offset] = clipPlane;
  if (nx === 0 && ny === 0 && nz === 0) return [];
  return anchors.flatMap(({ at }) =>
    nx * at[0] + ny * at[1] + nz * at[2] === offset
      ? [{ at, normal: [nx, ny, nz], onCut: true as const }]
      : [],
  );
}
