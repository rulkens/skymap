import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import { paintPanel } from './paintPanel';

/** A painted layer as an image URL, `width` pixels across. */
export function paintedUrl(
  frame: PanelFrame,
  width: number,
  colour: Parameters<typeof paintPanel>[2],
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round((width * frame.height) / frame.width);
  paintPanel(canvas, frame, colour);
  return canvas.toDataURL();
}
