import type { SimStepMode } from '../../../../../@types/sim/SimStepMode';

export const FROZEN_DEPOSIT_STATE_LABELS: Readonly<Record<SimStepMode, string>> = {
  normal: 'deposit runs live',
  warmingUp: 'warming up',
  frozen: 'frozen',
};
