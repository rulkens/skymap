/** The eye renderer's two maps, decoded with no colour-space conversion and no premultiplication. */
export type EyeMaps = {
  /** Iris colour (rgb) and relief height (alpha) as a polar strip: column = angle, row = true
   * radius (`corneaFragment.wesl`). */
  readonly iris: ImageBitmap;
  /** Sclera albedo (rgb) and tear-film relief (alpha) as a disc round the axis (`sclera.wesl`). */
  readonly sclera: ImageBitmap;
};
