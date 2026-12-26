/** What is drawn; kept across galaxies and reloads. */
export type TraceViewSettings = {
  readonly curves: boolean;
  readonly bands: boolean;
  readonly auto: boolean;
  readonly ellipses: boolean;
  readonly disc: boolean;
  readonly dust: boolean;
  readonly coverage: boolean;
  readonly faceOn: boolean;
  readonly polar: boolean;
  readonly dustOpacity: number;
  /** Fraction of the panel the dust hides behind the photo: 0 = dust everywhere. */
  readonly wipe: number;
  /** Trace angle at the unwrapped panel's left edge, degrees. */
  readonly seamDeg: number;
};
