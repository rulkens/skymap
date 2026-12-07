import type { FieldView } from '../../@types/FieldView';

import { FIELD_CACHE_MAX_FACE } from '../data/fieldCacheMaxFace';

/**
 * fieldCacheFaceSize — the cube face edge (px) whose texel angle at a face
 * centre equals a live target's at the view centre: a face spans tangent 2
 * over N texels, the live target `tanUp - tanDown` over its height. The
 * dust-map shaders band-limit on that angle, so a face at any other size
 * would not draw what the direct path draws. The finest view decides; null
 * over the cap.
 */
export function fieldCacheFaceSize(
  targetHeightPx: number,
  views: readonly FieldView[],
): number | null {
  let size = 0;
  for (const { frustum } of views) {
    const tanHalf = (frustum.tanUp - frustum.tanDown) / 2;
    size = Math.max(size, Math.ceil(targetHeightPx / tanHalf));
  }
  return size > 0 && size <= FIELD_CACHE_MAX_FACE ? size : null;
}
