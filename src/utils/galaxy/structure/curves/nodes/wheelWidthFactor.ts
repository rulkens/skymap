// A wheel notch scrolls about 100 px, which `deltaMode` may instead give as 3 lines or 1 page.
const PIXELS_PER_DELTA = [1, 100 / 3, 100];
const PER_NOTCH = 1.05;

/** What a wheel step multiplies a width by: exponential, so thin and wide bands feel the same. */
export function wheelWidthFactor(deltaY: number, deltaMode: number): number {
  return PER_NOTCH ** ((deltaY * PIXELS_PER_DELTA[deltaMode]!) / 100);
}
