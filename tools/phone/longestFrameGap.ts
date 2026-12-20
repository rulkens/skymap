import type { FrameGap } from './@types/FrameGap';

/**
 * The longest gap between consecutive frame times, in any order. A screencast
 * only emits a frame when the page changes, so a gap is a stretch with nothing
 * repainted: on a splash that animates, a frozen main thread. Undefined below
 * two frames. The tail after the last frame is not a gap, only a settled page.
 */
export function longestFrameGap(frameTimesMs: readonly number[]): FrameGap | undefined {
  const sorted = [...frameTimesMs].sort((a, b) => a - b);
  let longest: FrameGap | undefined;
  for (let i = 1; i < sorted.length; i++) {
    const startMs = sorted[i - 1] as number;
    const lengthMs = (sorted[i] as number) - startMs;
    if (longest === undefined || lengthMs > longest.lengthMs) longest = { startMs, lengthMs };
  }
  return longest;
}
