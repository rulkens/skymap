import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import { selectDisc } from '../document/selectDisc';

/** Whether the disc drawing stands where the panels would. */
export function selectDrawing(state: TraceRootState): boolean {
  return state.view.discOpen || !selectDisc(state);
}
