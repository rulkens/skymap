import type { SimStepMode } from '../../../@types/sim/SimStepMode';
import type { RootState } from '../../store/types';
import { selectDepositFreeze } from './selectDepositFreeze';

/**
 * selectSimStepMode — frozen steps only on a fully warmed-up field: a frozen step never
 * writes the deposit, so a run on a half-converged field stays wrong for good.
 */
export function selectSimStepMode(s: RootState): SimStepMode {
  if (!selectDepositFreeze(s)) return 'normal';
  const { warmup } = s.sim;
  return warmup !== null && warmup.done === warmup.total ? 'frozen' : 'warmingUp';
}
