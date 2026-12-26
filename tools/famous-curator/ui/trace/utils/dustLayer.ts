import type { DustMap } from '../../../@types/trace/DustMap';
import { dustColour } from './dustColour';
import { sampleDust } from './sampleDust';

/**
 * The colour of the dust overlay at a disc-plane point: heat of the column, hatched holes.
 * `solid` is for the wipe, which compares dust with photo; otherwise thin dust stays see-through.
 */
export function dustLayer(
  map: DustMap,
  show: { dust: boolean; coverage: boolean; solid: boolean },
): (angle: number, radius: number) => [number, number, number, number] | null {
  return (angle, radius) => {
    const hit = sampleDust(map, angle, radius);
    if (!hit) return null;
    if (show.coverage && !hit.covered) {
      const stripe = Math.floor(angle * 24 + radius * 60) % 2 === 0;
      return stripe ? [190, 40, 220, 255] : [60, 0, 90, 255];
    }
    if (!show.dust) return null;
    const alpha = show.solid ? 255 : Math.round(255 * Math.min(1, hit.column / 1.5));
    return [...dustColour(hit.column), alpha];
  };
}
