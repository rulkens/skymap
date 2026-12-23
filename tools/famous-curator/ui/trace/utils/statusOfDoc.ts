import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceStatus } from '../../../@types/trace/TraceStatus';

export function statusOfDoc(doc: Pick<TraceDoc, 'arms' | 'centre' | 'done'>): TraceStatus {
  if (doc.done) return 'done';
  const said = doc.arms || doc.centre;
  return said ? 'started' : 'new';
}
