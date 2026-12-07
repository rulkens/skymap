import type { FieldCensusHeader } from './FieldCensusHeader';
import type { FieldCensusRect } from './FieldCensusRect';

/** A header with its screen rectangle in tangent space and texels per tangent unit. */
export type FieldCensusView = {
  h: FieldCensusHeader;
  screen: FieldCensusRect;
  sx: number;
  sy: number;
};
