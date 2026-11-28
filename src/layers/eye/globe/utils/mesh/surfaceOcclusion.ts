import type { EyeSurface } from '../../@types/geometry/EyeSurface';

/** The surfaces' baked occlusion (`EyeSurface.occlusion`) in order, as one vertex buffer's data for
 * their merged mesh; a surface the file gives none (a GLB from before the bake) is unoccluded. */
export function surfaceOcclusion(surfaces: readonly EyeSurface[]): Float32Array {
  const out = new Float32Array(surfaces.reduce((sum, s) => sum + (s.positions.length / 3) * 2, 0));
  let at = 0;
  for (const { positions, occlusion } of surfaces) {
    const length = (positions.length / 3) * 2;
    if (occlusion === null) out.fill(1, at, at + length);
    else out.set(occlusion, at);
    at += length;
  }
  return out;
}
