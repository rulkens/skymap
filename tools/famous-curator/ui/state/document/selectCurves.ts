import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';

/** The curves on screen: the corrected ones, or the traced while none is corrected. */
export function selectCurves({ document }: TraceRootState): readonly GalaxyArmCurve[] {
  return document.history.now.arms ?? document.base.traceCurves;
}
