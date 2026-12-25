import type { GalaxyArmCurve } from './GalaxyArmCurve';
import type { GalaxyOutline } from './GalaxyOutline';

/**
 * The drawn structure of one galaxy, as a galaxy document and a correction file both hold it. A
 * part left out: nobody has said.
 */
export type GalaxyStructure = {
  readonly arms: readonly GalaxyArmCurve[];
  /** The bulge and the bar, at most two; `centreParts` says which is which. Empty: neither. */
  readonly centre?: readonly GalaxyOutline[];
};
