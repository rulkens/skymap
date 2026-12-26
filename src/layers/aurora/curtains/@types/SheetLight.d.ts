/**
 * How the march lights a curtain's cross-section: a wide dim body with thin brighter strands
 * inside it. Read every frame, so a change shows at once and nothing is baked again.
 */
export type SheetLight = {
  /** A strand's light per km against the body's it runs in. */
  readonly strandGain: number;
  /** Scales all the curtains' light; the diffuse and red layers keep theirs. */
  readonly brightness: number;
};
