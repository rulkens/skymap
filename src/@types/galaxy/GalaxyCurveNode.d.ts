/** One sample of a curve, in the deprojected disc plane (x along the major axis, y down). */
export type GalaxyCurveNode = {
  /** atan2(y, x) in radians, unwrapped along the curve; used as the disc-plane angle. */
  readonly angle: number;
  /** 1 = the disc's outer radius. */
  readonly radius: number;
  /** FWHM across the curve, same unit. */
  readonly width: number;
  /** Crest over local azimuthal mean, minus 1. */
  readonly contrast: number;
  /** The stretch from this node to the next is in doubt: a tracer is scored neither way on it. */
  readonly unsure?: true;
  /** Where the dust lane runs from this node, in widths: negative is inward. Absent if unmeasured. */
  readonly laneOffset?: number;
  /** The lane's crest over the dust across the arm, minus 1. */
  readonly laneStrength?: number;
};
