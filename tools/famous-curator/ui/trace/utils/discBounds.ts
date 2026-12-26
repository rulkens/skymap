import type { PanelFrame } from '../../../@types/trace/PanelFrame';

/** The box around the disc's outline in a panel, with a margin. */
export function discBounds(frame: PanelFrame): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const points = Array.from({ length: 72 }, (_, i) => frame.toPanel((i / 72) * 2 * Math.PI, 1.04));
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
