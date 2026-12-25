import type { TraceEllipse } from '../../../@types/galaxyStructure/TraceEllipse';

/** The strongest constant-angle two-fold feature, with what speaks for it being a bar. */
export type BarCandidate = {
  readonly ellipse: TraceEllipse;
  /** Peak m=2 amplitude over the mean, deprojected. */
  readonly strength: number;
  /** Spread of the crest angle along it, radians. */
  readonly twist: number;
  /** m=4 amplitude at the peak: straight-sided bars have it, ovals less. */
  readonly boxiness: number;
  /** Least amplitude, on the crest angle, shortly beyond the end, over the peak. */
  readonly after: number;
  /** 1 - b/a in the disc plane. */
  readonly elongation: number;
  /** 1 along the minor axis (where deprojection stretches a round bulge), -1 along the major. */
  readonly minorness: number;
  /** ln of the light along over across, most of the way out. */
  readonly contrast: number;
  /** ln of the light along it at 0.8 over 0.35 of its length, and at 1.3 over 0.8. */
  readonly flatness: number;
  readonly cutoff: number;
  /** ln of its end over where the constant angle starts. */
  readonly reach: number;
};
