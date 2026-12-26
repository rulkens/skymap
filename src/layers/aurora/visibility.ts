// Data only: `appVisibility.ts` derives core's address types from this. The band measures from
// Earth's live position: past it the shell is a few pixels and the fullscreen march is skipped.

import type { VisibilityEntry } from '../../@types/engine/layer/VisibilityEntry';
import { SCENE_EARTH } from '../../data/bodies/sceneEarth';
import { SCALE_UNITS } from '../../data/scaleUnits';

export const auroraVisibility = [
  {
    key: 'aurora',
    bands: {
      nearEarth: {
        out: [150_000 * SCALE_UNITS.KM_TO_MPC, 400_000 * SCALE_UNITS.KM_TO_MPC],
        from: SCENE_EARTH.id,
      },
    },
  },
] as const satisfies readonly VisibilityEntry[];
