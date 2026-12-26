import type { PanelFrame } from '../../../@types/trace/PanelFrame';

/**
 * Fills a canvas by asking `colour` what lies under each of its pixels, in disc-plane polar
 * coordinates. A null leaves the pixel transparent.
 */
export function paintPanel(
  canvas: HTMLCanvasElement,
  frame: PanelFrame,
  colour: (angle: number, radius: number) => readonly [number, number, number, number] | null,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const image = context.createImageData(width, height);
  const sx = frame.width / width;
  const sy = frame.height / height;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const at = frame.fromPanel((col + 0.5) * sx, (row + 0.5) * sy, Math.PI);
      const rgba = colour(at.angle, at.radius);
      if (rgba) image.data.set(rgba, (row * width + col) * 4);
    }
  }
  context.putImageData(image, 0, 0);
}
