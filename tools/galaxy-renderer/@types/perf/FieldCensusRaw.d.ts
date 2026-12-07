import type { FieldCensusPoseCapture } from './FieldCensusPoseCapture';
import type { FieldCensusRecords } from './FieldCensusRecords';

/** The browser phase's output: records once, one capture per pose. */
export type FieldCensusRaw = {
  rec: FieldCensusRecords;
  poses: Record<string, FieldCensusPoseCapture>;
};
