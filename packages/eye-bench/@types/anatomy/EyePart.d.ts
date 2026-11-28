import type { EyeSubLayerId } from '../../../../src/layers/eye/globe/@types/subLayers/EyeSubLayerId';
import type { AnatomyFrame } from './AnatomyFrame';
import type { EyeAnchor } from './EyeAnchor';

/** One labelled part of the eye. */
export type EyePart = {
  readonly id: string;
  /** The text drawn, as the owner named it. */
  readonly name: string;
  /** The sub-layer the part belongs to: its label shows only while that sub-layer is drawn. */
  readonly subLayer: EyeSubLayerId;
  readonly anchor: (frame: AnatomyFrame, pupilRadiusMm: number) => EyeAnchor;
};
