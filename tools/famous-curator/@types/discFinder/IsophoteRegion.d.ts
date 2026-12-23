/** The connected area above one brightness level, as the ellipse with its second moments. */
export type IsophoteRegion = {
  readonly x: number;
  readonly y: number;
  /** Semi-major axis, pixels. */
  readonly a: number;
  /** b/a */
  readonly q: number;
  /** Major axis from +x toward +y, radians. */
  readonly pa: number;
  /** Region area over the ellipse's: 1 for a filled ellipse. */
  readonly fill: number;
  /** Share of the image border the region covers. */
  readonly cropped: number;
};
