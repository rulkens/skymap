/** The eye renderer's maps, decoded with no colour-space conversion and no premultiplication. */
export type EyeMaps = {
  /** Iris colour (rgb) and relief height (alpha) as a polar strip: column = angle, row = true
   * radius (`iris.wesl`). */
  readonly iris: ImageBitmap;
  /** Sclera albedo (rgb) and tear-film relief (alpha) as a disc round the axis (`sclera.wesl`). */
  readonly sclera: ImageBitmap;
  /** The optic nerve's sheath, the same encoding, in its own chart (`EyeNerveSheathChart`). */
  readonly nerveSheath: ImageBitmap;
  /** Retina albedo (sRGB-coded rgb) and vessel optical depth (alpha), a disc about the back pole
   * (`retinaFragment.wesl`); decoded with `EyeRetinaMaterial`. */
  readonly retinaMaterial: ImageBitmap;
  /** Retina vessel oxygenation (r), tangent normal (g b) and height (alpha), linear; same disc. */
  readonly retinaRelief: ImageBitmap;
  /** The meridian tissue map (`cutFaceFragment.wesl`): ids (r, never filtered), signed border
   * distance (g), depth (b), polar angle (alpha); every byte data. */
  readonly tissue: ImageBitmap;
};
