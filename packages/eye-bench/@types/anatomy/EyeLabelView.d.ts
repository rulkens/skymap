import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { EyeView } from '../../../../src/layers/eye/globe/@types/EyeView';

/** The eye as this frame draws it, for its labels: a part's label shows only while its sub-layer
 * is drawn and its anchor is in sight (`isPartShown`). */
export type EyeLabelView = {
  readonly view: EyeView;
  readonly flags: EyeDrawFlags;
};
