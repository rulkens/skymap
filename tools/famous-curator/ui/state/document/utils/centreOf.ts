import type { GalaxyOutline } from '../../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceDoc } from '../../../../@types/trace/TraceDoc';
import type { TraceDocBase } from '../../../../@types/trace/TraceDocBase';

/** The centre's outlines, the traced ones serving while none is corrected. */
export function centreOf(doc: TraceDoc, base: TraceDocBase): readonly GalaxyOutline[] {
  return doc.centre ?? base.tracedCentre;
}
