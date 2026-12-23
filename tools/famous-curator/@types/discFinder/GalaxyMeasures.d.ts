/** Numbers read off the deprojected light; what the type and bar decisions weigh. */
export type GalaxyMeasures = {
  /** Disc b/a. */
  readonly axisRatio: number;
  /** ln of the radius holding 80 % of the light over that holding 20 %. */
  readonly concentration: number;
  readonly sersicIndex: number;
  readonly bulgeShare: number;
  readonly bulgeRadius: number;
  /** Share of the light in compact knots, between 0.15 and 0.8 disc radii. */
  readonly knots: number;
  /** RMS of each ring about its own m=2 shape, over its mean: arms, knots and dust. */
  readonly roughness: number;
  /** Mean m=1 and m=2 amplitude in the outer disc. */
  readonly lopsided: number;
  readonly outerTwoFold: number;
  /** How fast the m=2 crest turns with ln radius in the outer disc, radians, weighted. */
  readonly winding: number;
  /** Residual of a half-turn about the nucleus, over the light. */
  readonly asymmetry: number;
  /** Nucleus from the outer isophotes' centre, disc radii. */
  readonly offset: number;
  readonly discConfidence: number;
};
