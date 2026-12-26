import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceStatus } from '../../../@types/trace/TraceStatus';

export function statusOfDoc(
  doc: Pick<TraceDoc, 'arms' | 'centre' | 'done' | 'alignment'>,
): TraceStatus {
  if (doc.done) return 'done';
  const { rotationDeg, scale } = doc.alignment;
  const said = doc.arms || doc.centre || rotationDeg !== 0 || scale !== 1;
  return said ? 'started' : 'new';
}
