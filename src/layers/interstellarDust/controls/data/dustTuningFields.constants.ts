import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import type { DustTuningKey } from '../@types/DustTuningKey';
import type { InterstellarDustView } from '../../@types/InterstellarDustView';

const CONTRAST = { min: 1, max: 4, step: 0.05, format: (v: number) => v.toFixed(2) };
const DENSITY = { min: 0, max: 30, step: 0.5, format: (v: number) => v.toFixed(1) };

/** The dust's DebugPanel sliders, by the view they tune; the density palette is a select row of its own. */
export const DUST_TUNING_FIELDS: Readonly<
  Record<InterstellarDustView, readonly SliderField<DustTuningKey>[]>
> = {
  extinction: [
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
    {
      key: 'redness',
      label: 'Redness',
      min: 0,
      max: 3,
      step: 0.05,
      format: (v) => v.toFixed(2),
      title: 'Exaggerates (above 1) or greys (below 1) the reddening. 1 is physical',
    },
  ],
  glow: [
    {
      key: 'glowContrast',
      label: 'Glow contrast',
      ...CONTRAST,
      title: 'Hides thin dust: higher values keep only the denser clouds',
    },
    {
      key: 'glowTrim',
      label: 'Glow trim',
      min: 0,
      max: 0.95,
      step: 0.01,
      format: (v) => v.toFixed(2),
      title: 'Cuts more of the thin end, after contrast',
    },
    {
      key: 'glowDensityScale',
      label: 'Glow density',
      ...DENSITY,
      title: 'Opacity of the dust: higher values fill the clouds in',
    },
    {
      key: 'glowExposure',
      label: 'Glow exposure',
      min: 1,
      max: 32,
      step: 0.5,
      format: (v) => v.toFixed(1),
      title: 'Brightens the densest cores past the top of the palette',
    },
  ],
  density: [
    {
      key: 'densityDensityScale',
      label: 'Density',
      ...DENSITY,
      title: 'Opacity of the dust: higher values fill the clouds in',
    },
    {
      key: 'densityContrast',
      label: 'Contrast',
      ...CONTRAST,
      title: 'Hides thin dust: higher values keep only the denser clouds',
    },
  ],
};
