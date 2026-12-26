import { fake } from '../../helpers/fake';
/** interstellarDust visibility — the dust is live from the Sun, so Earth-view stars get their τ (R15). */

import { describe, expect, it } from 'vitest';

import { interstellarDustVisibility } from '../../../src/layers/interstellarDust/visibility';
import { interstellarDustAssetRows } from '../../../src/layers/interstellarDust/volume/load/interstellarDustAssetRows';
import { bandValueOf } from '../../../src/services/engine/presentation/bandValueOf';
import { evaluateAssetDemand } from '../../../src/services/engine/wiring/evaluateAssetDemand';
import { deriveBodyStates } from '../../../src/services/engine/frame/deriveBodyStates';
import { SCENE_EARTH } from '../../../src/data/bodies/sceneEarth';
import { CONST_J2000 } from '../../../src/data/time/constJ2000';
import type { DemandCtx } from '../../../src/@types/loading/DemandCtx';
import type { EngineSettingsState } from '../../../src/@types/settings/EngineSettingsState';
import type { UiState } from '../../../src/@types/ui/UiState';
import type { InterstellarDustRuntime } from '../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';

const BODY_STATES = deriveBodyStates(CONST_J2000);
const EARTH = BODY_STATES.get(SCENE_EARTH.id)!.positionMpc;
const [entry] = interstellarDustVisibility;

const demandCtx: DemandCtx = {
  settings: fake<EngineSettingsState>({ interstellarDust: { enabled: true } }),
  ui: { paletteOpen: false } as UiState,
  slotState: () => 'idle',
  cameraPosMpc: EARTH,
  simDays: CONST_J2000,
  drawPxPerRad: 0,
  tier: 'medium',
  selectedKinds: new Set(),
};

describe('interstellarDust visibility', () => {
  it('a camera at Earth gets fade 1 and demands the pyramid and its jitter mask', () => {
    const fade = bandValueOf(entry, undefined, {
      drawCamPos: EARTH,
      snapshot: { bodyStates: BODY_STATES },
    });
    const rows = interstellarDustAssetRows({} as InterstellarDustRuntime);

    expect(fade).toBe(1);
    for (const row of rows) {
      expect(evaluateAssetDemand(row, demandCtx, interstellarDustVisibility)).toEqual({
        demand: true,
        release: false,
      });
    }
  });
});
