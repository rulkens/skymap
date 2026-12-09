import type { SliderRowField } from '../../../../../@types/ui/SliderRowField';

export const WARMUP_SLIDER_FIELDS: readonly SliderRowField<'warmupSteps'>[] = [
  {
    key: 'warmupSteps',
    label: 'warm-up steps',
    min: 1,
    max: 200,
    step: 1,
    format: (v) => v.toFixed(0),
    title:
      'Deposit-only steps that converge the frozen field before the run goes on. The part left unconverged is persistence to this power: 0.8^60 ≈ 1e-6.',
  },
];
