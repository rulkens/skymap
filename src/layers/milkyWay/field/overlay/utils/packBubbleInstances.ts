/**
 * packBubbleInstances — the bubble-view overlay's two independent placement lists (relic bubbles,
 * HII cavities — buildDustBubblePlacements.ts) as one column per `bubblePresent/vertex.wesl`
 * attribute: `centerAndRadius` (center.xyz, radius) and `kind`.
 *
 * Relics land first (kind 0), cavities second (kind 1) — the shader's own palette switch depends
 * on the kind value alone, not row order, but the tool's `createGalaxyModel.ts` sizes the buffer
 * to `relics.length + cavities.length` and expects that contiguous layout.
 */
import type { BubbleColumns } from '../@types/BubbleColumns';
import type { DustBubblePlacement } from '../../dust/@types/DustBubblePlacement';

const RELIC_KIND = 0;
const CAVITY_KIND = 1;

export function packBubbleInstances(
  relics: readonly DustBubblePlacement[],
  cavities: readonly DustBubblePlacement[],
): BubbleColumns {
  const count = relics.length + cavities.length;
  const centerAndRadius = new Float32Array(count * 4);
  const kind = new Float32Array(count);
  let row = 0;
  for (const [placements, k] of [
    [relics, RELIC_KIND],
    [cavities, CAVITY_KIND],
  ] as const) {
    for (const p of placements) {
      centerAndRadius.set(p.center, row * 4);
      centerAndRadius[row * 4 + 3] = p.radius;
      kind[row++] = k;
    }
  }
  return { count, centerAndRadius, kind };
}
