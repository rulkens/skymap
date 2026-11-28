/** Thin leader lines and their end dots, in px, drawn over the labels in the present pass. */
export type LeaderRenderer = {
  /** One leader per entry, `[x0, y0, x1, y1, r, g, b, a]` with the colour premultiplied by nothing;
   * the dot sits at (x1, y1). Sizes are device px. */
  readonly set: (
    leaders: readonly (readonly number[])[],
    viewportPx: readonly [number, number],
    widthPx: number,
    dotRadiusPx: number,
  ) => void;
  readonly draw: (pass: GPURenderPassEncoder) => void;
};
