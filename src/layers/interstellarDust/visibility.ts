// Data only: `appVisibility.ts` derives core's address types from this.

import type { VisibilityEntry } from '../../@types/engine/layer/VisibilityEntry';
import { SCALE_UNITS } from '../../data/scaleUnits';

const PC = SCALE_UNITS.PC_TO_MPC;
const KPC = SCALE_UNITS.KPC_TO_MPC;

// Out: the Gaia survey stars' 8 to 25 kpc handoff, so the measured stars and their measured dust
// leave together. In: nothing marches at planetary zoom, where τ = 0 is right.
export const interstellarDustVisibility = [
  {
    key: 'interstellarDust',
    bands: { dust: { in: [0.1 * PC, 1 * PC], out: [8 * KPC, 25 * KPC] } },
  },
] as const satisfies readonly VisibilityEntry[];
