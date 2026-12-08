import type { FieldDustSlices } from '../../dust/@types/FieldDustSlices';

/** The lanes derived per frame by `deriveFieldFrameLanes`; the rest ride `FieldHostTuning['render']`. */
export type FieldHeaderFrameLanes = {
  readonly analyticExposure: number;
  /** `render.cutFloor` × the caller's fade, so a fading field keeps the cut it has at full strength. */
  readonly cutFloor: number;
  readonly dustSlices: FieldDustSlices;
  readonly starGrainFeatureScale: number;
  /** `youngDiscFade` at this view's eye; multiplies the young tier's exposure alone. */
  readonly youngDiscFade: number;
};
