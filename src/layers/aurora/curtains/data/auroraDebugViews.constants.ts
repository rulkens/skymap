import type { AuroraDebugView } from '../../@types/AuroraDebugView';

/** Every debug view; a view's index is its code in `shaders/aurora/fragment.wesl` (the VIEW_*
 *  constants there), held equal by `tests/layers/aurora/curtains/data/auroraDebugViews.parity.test.ts`. */
export const AURORA_DEBUG_VIEWS: readonly AuroraDebugView[] = [
  'final',
  'outline',
  'arcs',
  'fluid',
  'footprint',
  'dye reach',
  'height profile',
  'step count',
];
