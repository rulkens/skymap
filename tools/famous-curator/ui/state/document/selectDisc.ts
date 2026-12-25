import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';

export function selectDisc({ document }: TraceRootState): DiscGeometry | null {
  return document.history.now.drawnDisc ?? document.base.recipeDisc;
}
