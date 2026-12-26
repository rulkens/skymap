import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import { selectSettledDoc } from './selectSettledDoc';

export function selectSettledCurves(state: TraceRootState): readonly GalaxyArmCurve[] {
  return selectSettledDoc(state).arms ?? state.document.base.traceCurves;
}
