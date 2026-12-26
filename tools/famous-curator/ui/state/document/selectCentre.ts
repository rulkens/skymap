import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';

/** The bulge and bar on screen: the owner's word over the tracer's. */
export function selectCentre({ document }: TraceRootState): readonly GalaxyOutline[] {
  return document.history.now.centre ?? document.base.tracedCentre;
}
