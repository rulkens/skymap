import type { Vec2 } from '../../../shared/src/@types/math/Vec2';

/** One frame's drag: the pointer's travel and the canvas size that rates the site arm's turn (CSS px). */
export type DragPayload = {
  readonly dxPx: number;
  readonly dyPx: number;
  readonly viewportPx: Vec2;
};
