import type { PxRect } from '../../../@types/anatomy/PxRect';

/** The panel's on-screen rectangle in the canvas's pixels; null when it is absent or empty (`ui=0`). */
export function panelRectPx(panel: HTMLElement | null, canvas: HTMLCanvasElement): PxRect | null {
  if (panel === null) return null;
  const box = panel.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return null;
  const canvasBox = canvas.getBoundingClientRect();
  const scale = canvas.width / canvas.clientWidth;
  return {
    left: (box.left - canvasBox.left) * scale,
    top: (box.top - canvasBox.top) * scale,
    right: (box.right - canvasBox.left) * scale,
    bottom: (box.bottom - canvasBox.top) * scale,
  };
}
