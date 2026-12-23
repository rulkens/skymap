import { useEffect, useRef } from 'react';
import type { GalaxyCurveNode } from '../../../../../src/@types/galaxy/GalaxyCurveNode';
import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import { closestOnCurve } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/closestOnCurve';
import { curveSegment } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/curveSegment';

/** Screen pixels from the line, and from a handle that then wins. */
const LINE_REACH = 6;
const HANDLE_REACH = 10;

/**
 * The point a press would add to the selected line, drawn by writing the circle's attributes:
 * it follows the pointer without a React render.
 */
export function useTraceGhost(
  nodes: readonly GalaxyCurveNode[] | null,
  frame: PanelFrame,
  px: number,
) {
  const circle = useRef<SVGCircleElement>(null);

  const hide = (): void => circle.current?.setAttribute('visibility', 'hidden');
  useEffect(() => {
    hide();
  }, [nodes, frame, px]);

  /** Where on the line a press at panel `(x, y)` would add, showing or hiding the ghost. */
  const track = (x: number, y: number, target: EventTarget): number | null => {
    hide();
    if (!nodes || (target as Element).closest('[data-handle]')) return null;
    // A panel that runs angle across repeats the line a turn to either side.
    const shifts = frame.wrap ? [-2, -1, 0, 1, 2].map((turn) => turn * frame.wrap!) : [0];
    const place = (n: { angle: number; radius: number }) => frame.toPanel(n.angle, n.radius);
    let best = { at: 0, distance: Infinity, shift: 0 };
    for (const shift of shifts) {
      const hit = closestOnCurve(nodes, [x - shift, y], place);
      if (hit && hit.distance < best.distance) best = { ...hit, shift };
    }
    if (best.distance > LINE_REACH * px) return null;
    const taken = nodes.some((node) => {
      const [hx, hy] = place(node);
      return Math.hypot(hx + best.shift - x, hy - y) < HANDLE_REACH * px;
    });
    if (taken) return null;
    const segment = Math.floor(best.at);
    const [gx, gy] = place(curveSegment(nodes, segment)(best.at - segment));
    circle.current?.setAttribute('cx', String(gx + best.shift));
    circle.current?.setAttribute('cy', String(gy));
    circle.current?.setAttribute('visibility', 'visible');
    return best.at;
  };

  return { circle, track, hide };
}
