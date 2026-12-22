// Data only: `appVisibility.ts` derives core's address types from this.

import type { VisibilityEntry } from '../../@types/engine/layer/VisibilityEntry';
import { SCALE_UNITS } from '../../data/scaleUnits';

const KPC = SCALE_UNITS.KPC_TO_MPC;

// No `in` edge: Earth-view stars need the dust in front of them (R15). Out: the Gaia survey
// stars' 8 to 25 kpc handoff, so the measured stars and their measured dust leave together.
export const interstellarDustVisibility = [
  {
    key: 'interstellarDust',
    bands: { dust: { out: [8 * KPC, 25 * KPC] } },
  },
] as const satisfies readonly VisibilityEntry[];
