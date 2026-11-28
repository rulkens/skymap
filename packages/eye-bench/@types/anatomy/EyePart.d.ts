import type { AnatomyFrame } from './AnatomyFrame';
import type { EyeAnchor } from './EyeAnchor';

/** One labelled part of the eye. */
export type EyePart = {
  readonly id: string;
  /** The text drawn, as the owner named it. */
  readonly name: string;
  readonly anchor: (frame: AnatomyFrame, pupilRadiusMm: number) => EyeAnchor;
};
