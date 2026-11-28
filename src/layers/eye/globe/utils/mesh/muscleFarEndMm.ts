import type { EyeSurface } from '../../@types/geometry/EyeSurface';

/**
 * Per vertex of `surfaces`, in order, mm along its muscle to the muscle's far end (its farthest
 * point from the insertion along the fibre frame, `muscleFibreFrames`' first value): what the
 * far end's dissolve (shaders/eye/clip.wesl `endFaded`) ramps over.
 */
export function muscleFarEndMm(
  surfaces: readonly EyeSurface[],
  frames: Float32Array,
): Float32Array {
  const farthest = new Map<string, number>();
  let at = 0;
  for (const { node, positions } of surfaces) {
    for (let vertex = 0; vertex < positions.length / 3; vertex++, at++) {
      farthest.set(node, Math.max(farthest.get(node) ?? -Infinity, frames[3 * at]!));
    }
  }
  const out = new Float32Array(at);
  at = 0;
  for (const { node, positions } of surfaces) {
    const end = farthest.get(node)!;
    for (let vertex = 0; vertex < positions.length / 3; vertex++, at++) {
      out[at] = end - frames[3 * at]!;
    }
  }
  return out;
}
