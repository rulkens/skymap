/** The iris's rounded pupil margin as a torus round the optical axis: its tube's centre circle
 * (radius and z, mm) and the tube's radius. The tube's inside, `centreRadiusMm - tubeRadiusMm`,
 * is the pupil's true radius. */
export type EyeIrisMargin = {
  readonly centreRadiusMm: number;
  readonly centreZMm: number;
  readonly tubeRadiusMm: number;
};
