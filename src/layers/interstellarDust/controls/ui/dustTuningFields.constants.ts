import {
  setExtinctionRedness,
  setExtinctionRv,
} from '../../../../state/settings/core/extinctionSlice';
import {
  writeInterstellarDustExtinction,
  writeInterstellarDustLook,
} from '../../state/interstellarDust/slice';
import type { DustSliderRow } from '../@types/DustSliderRow';
import type { InterstellarDustView } from '../../@types/InterstellarDustView';

const CONTRAST = { min: 1, max: 4, step: 0.05, format: (v: number) => v.toFixed(2) };
const DENSITY = { min: 0, max: 30, step: 0.5, format: (v: number) => v.toFixed(1) };

/** The dust's DebugPanel sliders, by the view they tune; each row carries its own read and write. */
export const DUST_TUNING_FIELDS: Readonly<Record<InterstellarDustView, readonly DustSliderRow[]>> =
  {
    extinction: [
      {
        key: 'extinctionDensityScale',
        read: ({ dust }) => dust.extinction.densityScale,
        write: (v) => writeInterstellarDustExtinction({ densityScale: v }),
        label: 'Extinction density',
        min: 0,
        max: 4,
        step: 0.05,
        format: (v) => `${v.toFixed(2)}×`,
        title: 'Multiplies the optical depth; 1 is the map as measured',
      },
      {
        key: 'extinctionScale',
        read: ({ dust }) => dust.extinction.scale,
        write: (v) => writeInterstellarDustExtinction({ scale: v }),
        label: 'Extinction resolution',
        min: 1,
        max: 6,
        step: 1,
        format: (v) => `1/${v}`,
        title: 'Size of the extinction texture, as a fraction of the screen',
      },
      {
        key: 'rv',
        read: ({ extinction }) => extinction.rv,
        write: (v) => setExtinctionRv(v),
        label: 'R_V',
        min: 2,
        max: 6,
        step: 0.1,
        format: (v) => v.toFixed(1),
        title: 'Reddening law: higher values redden less. 3.1 is the Milky Way average',
      },
      {
        key: 'redness',
        read: ({ extinction }) => extinction.redness,
        write: (v) => setExtinctionRedness(v),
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
        read: ({ dust }) => dust.glow.contrast,
        write: (v) => writeInterstellarDustLook({ look: 'glow', patch: { contrast: v } }),
        label: 'Glow contrast',
        ...CONTRAST,
        title: 'Hides thin dust: higher values keep only the denser clouds',
      },
      {
        key: 'glowTrim',
        read: ({ dust }) => dust.glow.trim,
        write: (v) => writeInterstellarDustLook({ look: 'glow', patch: { trim: v } }),
        label: 'Glow trim',
        min: 0,
        max: 0.95,
        step: 0.01,
        format: (v) => v.toFixed(2),
        title: 'Cuts more of the thin end, after contrast',
      },
      {
        key: 'glowDensityScale',
        read: ({ dust }) => dust.glow.densityScale,
        write: (v) => writeInterstellarDustLook({ look: 'glow', patch: { densityScale: v } }),
        label: 'Glow density',
        ...DENSITY,
        title: 'Opacity of the dust: higher values fill the clouds in',
      },
      {
        key: 'glowExposure',
        read: ({ dust }) => dust.glow.exposure,
        write: (v) => writeInterstellarDustLook({ look: 'glow', patch: { exposure: v } }),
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
        read: ({ dust }) => dust.density.densityScale,
        write: (v) => writeInterstellarDustLook({ look: 'density', patch: { densityScale: v } }),
        label: 'Density',
        ...DENSITY,
        title: 'Opacity of the dust: higher values fill the clouds in',
      },
      {
        key: 'densityContrast',
        read: ({ dust }) => dust.density.contrast,
        write: (v) => writeInterstellarDustLook({ look: 'density', patch: { contrast: v } }),
        label: 'Contrast',
        ...CONTRAST,
        title: 'Hides thin dust: higher values keep only the denser clouds',
      },
    ],
  };
