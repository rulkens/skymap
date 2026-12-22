import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import type { SheetLight } from '../@types/SheetLight';

/** The shipped look. Values settled in the debug panel are copied back here. */
export const SHEET_LIGHT_DEFAULTS: SheetLight = {
  strandGain: 6,
  brightness: 1,
};

/** The debug panel's "Sheet" rows the march reads directly. */
export const SHEET_LIGHT_RANGES: readonly SliderField<keyof SheetLight>[] = [
  {
    key: 'strandGain',
    label: 'Strand brightness',
    min: 0,
    max: 12,
    step: 0.25,
    format: (v) => `${v.toFixed(2)}×`,
    title:
      'How bright the thin strands inside a curtain are against its soft body; 0 leaves only the body',
  },
  {
    key: 'brightness',
    label: 'Brightness',
    min: 0.2,
    max: 3,
    step: 0.05,
    format: (v) => `${v.toFixed(2)}×`,
    title: 'Scales the curtains’ light, body and strands alike',
  },
];
