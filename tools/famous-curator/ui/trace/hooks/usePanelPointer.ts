import { useRef, type PointerEvent } from 'react';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { TracePanelProps } from '../components/TracePanel/TracePanel';
import type { usePanelView } from './usePanelView';
import { useTraceGhost } from './useTraceGhost';

/** The pointer over a panel: a drag pans, a click picks, a press near the line adds a point. */
export function usePanelPointer(
  panel: ReturnType<typeof usePanelView>,
  { frame, line, drag, onClickAt, onInsert }: TracePanelProps,
) {
  const pan = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const ghost = useTraceGhost(line, frame, panel.px);

  const pointAt = (e: PointerEvent): TraceMark => {
    const at = panel.toFrame(e.clientX, e.clientY);
    return frame.fromPanel(at.x, at.y, Math.PI);
  };

  const handlers = {
    onPointerDownCapture: (e: PointerEvent): void => {
      if (e.button !== 0) return;
      const at = panel.toFrame(e.clientX, e.clientY);
      const hit = ghost.track(at.x, at.y, e.target);
      if (hit === null) return;
      // Neither a pick of what lies under it nor a pan.
      e.stopPropagation();
      ghost.hide();
      onInsert(hit);
    },
    onPointerLeave: ghost.hide,
    onPointerDown: (e: PointerEvent): void => {
      // Only the main button pans, places a draft point or picks.
      if (e.button !== 0) return;
      pan.current = { x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: PointerEvent): void => {
      drag.point(pointAt(e));
      if (e.buttons & 1) ghost.hide();
      else {
        const at = panel.toFrame(e.clientX, e.clientY);
        ghost.track(at.x, at.y, e.target);
      }
      const from = pan.current;
      if (!from || !(e.buttons & 1)) return;
      if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return;
      panel.panBy(e.clientX - from.x, e.clientY - from.y);
      pan.current = { x: e.clientX, y: e.clientY, moved: true };
    },
    onPointerUp: (e: PointerEvent): void => {
      if (pan.current && !pan.current.moved) onClickAt(pointAt(e));
      pan.current = null;
      drag.release();
    },
  };

  return { ghost: ghost.circle, handlers };
}
