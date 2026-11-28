/** One cut-edge mode as the shader takes it (shaders/eye/clip.wesl); a zero width turns that effect off. */
export type EyeCutEdgeWidths = {
  /** How far from the plane (mm) the surfaces and the cap's rim lean into a rounded lip. */
  readonly bevelMm: number;
  /** How far past the plane (mm) the removed half still shows, dithered away. */
  readonly ghostMm: number;
};
