import type { PickWindowNdc } from '../../../../@types/engine/frame/PickWindowNdc';

/** The visual band always covers the whole canvas. */
export const WHOLE_CANVAS_NDC: PickWindowNdc = { centre: [0, 0], halfExtent: [1, 1] };
