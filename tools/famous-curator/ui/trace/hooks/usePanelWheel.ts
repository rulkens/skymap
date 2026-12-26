import { useEffect, type RefObject } from 'react';
import { createWheelGesture } from '../../../../../src/utils/input/createWheelGesture';
import { wheelWidthFactor } from '../../../../../src/utils/input/wheelWidthFactor';

/** The wheel over a panel: a point of the selected curve takes a width, anything else zooms. */
export function usePanelWheel(
  svg: RefObject<SVGSVGElement | null>,
  zoomAt: (clientX: number, clientY: number, deltaY: number) => void,
  onWidthScroll: (curve: number, node: number, factor: number) => void,
  onWidthScrollEnd: () => void,
): void {
  useEffect(() => {
    const node = svg.current!;
    const gesture = createWheelGesture<{ curve: number; node: number }>(onWidthScrollEnd);
    // Not React's `onWheel`, which is passive and cannot stop the page scrolling.
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const point = (e.target as Element).closest<SVGElement>('[data-point]');
      const under = point
        ? { curve: Number(point.dataset.curveIndex), node: Number(point.dataset.point) }
        : null;
      const held = gesture.step(e.ctrlKey, under);
      if (held) {
        onWidthScroll(held.curve, held.node, wheelWidthFactor(e.deltaY, e.deltaMode));
        return;
      }
      zoomAt(e.clientX, e.clientY, e.deltaY);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', onWheel);
      gesture.stop();
    };
  }, [svg, zoomAt, onWidthScroll, onWidthScrollEnd]);
}
