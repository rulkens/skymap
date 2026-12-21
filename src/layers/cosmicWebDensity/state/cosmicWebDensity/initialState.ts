/**
 * Master toggle defaults ON so the overlay renders as soon as a field's
 * cube arrives. `items` carries every shippable field from boot: each
 * source row supplies the look via `buildVolumeFieldSettings`, `enabled` /
 * `intensity` are literals here — the app-state half no row provides.
 */

import { buildVolumeFieldSettings } from '../../../../utils/volume/buildVolumeFieldSettings';
import { MCPM_ENTRY } from '../../sources/mcpm';
import { MCPM_2MRS_ENTRY } from '../../sources/mcpm-2mrs';
import { MCPM_WORKBENCH_ENTRY } from '../../sources/mcpm-workbench';
import type { CosmicWebDensitySettings } from '../../@types/CosmicWebDensitySettings';

const items: CosmicWebDensitySettings['items'] = {
  mcpm: { ...buildVolumeFieldSettings(MCPM_ENTRY), enabled: true, intensity: 1.0 },
  'mcpm-2mrs': {
    ...buildVolumeFieldSettings(MCPM_2MRS_ENTRY),
    enabled: false,
    intensity: 1.0,
  },
  // Off pending a promotion decision — see docs/research/mcpm-trace-mass-offset.md.
  'mcpm-workbench': {
    ...buildVolumeFieldSettings(MCPM_WORKBENCH_ENTRY),
    enabled: false,
    intensity: 1.0,
  },
};

export const initialState: CosmicWebDensitySettings = {
  enabled: true,
  items,
};
