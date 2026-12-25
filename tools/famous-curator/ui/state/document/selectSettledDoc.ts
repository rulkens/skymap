import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';

// What need not follow a drag reads this: a stroke's first edit pushes the document before it to
// the past, and its later ones replace only `now`.
export function selectSettledDoc({ document }: TraceRootState): TraceDoc {
  const { history, stroke } = document;
  return stroke === null ? history.now : (history.past.at(-1) ?? history.now);
}
