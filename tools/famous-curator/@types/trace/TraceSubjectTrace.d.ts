import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import type { GalaxyOutline } from '../../../../src/@types/galaxy/GalaxyOutline';

/** A tracer's output as the trace view holds it: in the terms of an annotation. */
export type TraceSubjectTrace = {
  readonly tracer: string;
  readonly arms: readonly GalaxyArmCurve[];
  readonly centre?: readonly GalaxyOutline[];
};
