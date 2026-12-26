import { fake } from '../../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { frameBodyStates } from '../../../../src/services/engine/frame/frameBodyStates';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { CONST_J2000 } from '../../../../src/data/time/constJ2000';
import type { SelectionKindRow } from '../../../../src/@types/engine/layer/SelectionKindRow';
import type { DrivenSelectionRow } from '../../../../src/@types/engine/DrivenSelectionRow';
import type { PlacedRow } from '../../../../src/@types/engine/selection/PlacedRow';

const AT = CONST_J2000 + 5;
const REF = { type: 'satellite', noradId: 25544 } as const;
const MOVING = fake<DrivenSelectionRow & PlacedRow>({
  type: 'satellite',
  positionMpc: [1e-5, 0, 0],
  driver: { poseId: 'transient:satellite-25544', followsSimClock: true, placedEachFrame: true },
});

describe('frameBodyStates', () => {
  // A pointer sweep would otherwise extract every satellite it crosses, every frame.
  it('never places a hovered satellite', () => {
    const extractRow = vi.fn(() => MOVING);
    const out = frameBodyStates(
      {
        selection: {
          hover: REF,
          select: null,
          focus: null,
          pending: { select: null, focus: null },
        },
        selectionRows: {
          hover: MOVING,
          select: null,
          focus: null,
          ids: { hover: null, select: null, focus: null },
        },
        settings: { debug: { siteSeatOffsetsM: {} } },
      },
      [fake<SelectionKindRow>({ type: 'satellite', extractRow })],
      AT,
    );
    expect(out).toBe(deriveBodyStates(AT));
    expect(extractRow).not.toHaveBeenCalled();
  });
});
