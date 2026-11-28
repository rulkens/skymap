/** The crystalline lens's front surface behind the pupil, as a sphere centred on the optical axis
 * (mm, eye frame). */
export type EyeLensFront = {
  readonly centreZMm: number;
  readonly radiusMm: number;
};
