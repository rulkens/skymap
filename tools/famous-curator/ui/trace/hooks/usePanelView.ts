import { useCallback, useEffect, useRef, useState } from 'react';

/** A panel's zoom and pan: the viewBox it shows, and screen positions in its units. */
export function usePanelView(
  /** What shows before any zoom. */
  home: { x: number; y: number; width: number; height: number },
  /** Changes when the content does, to drop the zoom. */
  resetKey: string,
) {
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState<{ cx: number; cy: number; w: number } | null>(null);
  const [clientSize, setClientSize] = useState({ w: 1, h: 1 });

  useEffect(() => {
    setBox(null);
  }, [resetKey]);
  useEffect(() => {
    const node = svg.current!;
    const observer = new ResizeObserver(() =>
      setClientSize({ w: node.clientWidth, h: node.clientHeight }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The viewBox takes the panel's shape, so a zoomed panel is used to its edges.
  const aspect = clientSize.h / clientSize.w;
  const rest = {
    cx: home.x + home.width / 2,
    cy: home.y + home.height / 2,
    w: Math.max(home.width, home.height / aspect),
  };
  const restRef = useRef(rest);
  restRef.current = rest;
  const view = box ?? rest;
  const h = view.w * aspect;
  const px = view.w / clientSize.w;

  const toFrame = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } =>
      new DOMPoint(clientX, clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse()),
    [],
  );

  /** Zooms about a screen position by one wheel step, out to half again the home view. */
  const zoomAt = useCallback(
    (clientX: number, clientY: number, deltaY: number): void => {
      const at = toFrame(clientX, clientY);
      setBox((old) => {
        const from = old ?? restRef.current;
        const w = Math.min(restRef.current.w * 1.5, from.w * Math.exp(deltaY * 0.0015));
        const k = w / from.w;
        return { cx: at.x + (from.cx - at.x) * k, cy: at.y + (from.cy - at.y) * k, w };
      });
    },
    [toFrame],
  );

  /** Moves the picture with a pointer that went `(dx, dy)` screen pixels. */
  const panBy = (dx: number, dy: number): void =>
    setBox({ cx: view.cx - dx * px, cy: view.cy - dy * px, w: view.w });

  const viewBox = `${view.cx - view.w / 2} ${view.cy - h / 2} ${view.w} ${h}`;
  return { svg, viewBox, px, toFrame, zoomAt, panBy };
}
