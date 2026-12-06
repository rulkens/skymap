import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import type { DustTuningKey } from '../@types/DustTuningKey';

/** The dust's DebugPanel knobs; the glow's palette is fixed, so it has no row. */
export const DUST_TUNING_FIELDS: readonly SliderField<DustTuningKey>[] = [
  {
    key: 'glowIntensity',
    label: 'Glow intensity',
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'glowContrast',
    label: 'Glow contrast',
    min: 0.25,
    max: 4,
    step: 0.05,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'glowTrim',
    label: 'Glow trim',
    min: 0,
    max: 0.95,
    step: 0.01,
    format: (v) => v.toFixed(2),
  },
  {
    key: 'glowDensityScale',
    label: 'Glow density',
    min: 0,
    max: 1500,
    step: 1,
    format: (v) => v.toFixed(0),
  },
  {
    key: 'glowExposure',
    label: 'Glow exposure',
    min: 1,
    max: 32,
    step: 0.5,
    format: (v) => v.toFixed(1),
  },
  {
    key: 'extinctionDensityScale',
    label: 'Extinction density',
    min: 0,
    max: 4,
    step: 0.05,
    format: (v) => `${v.toFixed(2)}×`,
    title: 'Multiplies the optical depth; 1 is the map as measured',
  },
  {
    key: 'extinctionScale',
    label: 'Extinction resolution',
    min: 1,
    max: 6,
    step: 1,
    format: (v) => `1/${v}`,
    title: 'Size of the extinction texture, as a fraction of the screen',
  },
  {
    key: 'rv',
    label: 'R_V',
    min: 2,
    max: 6,
    step: 0.1,
    format: (v) => v.toFixed(1),
    title: 'Reddening law: higher values redden less. 3.1 is the Milky Way average',
  },
];
