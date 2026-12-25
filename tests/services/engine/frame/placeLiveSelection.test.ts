import { fake } from '../../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { placeLiveSelection } from '../../../../src/services/engine/frame/placeLiveSelection';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { CONST_J2000 } from '../../../../src/data/time/constJ2000';
import { asSceneBodyId } from '../../../../src/utils/scene/asSceneBodyId';
import type { SelectionKindRow } from '../../../../src/@types/engine/layer/SelectionKindRow';
import type { TransientBodyId } from '../../../../src/@types/scene/TransientBodyId';
import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import type { SelectionRefBase } from '../../../../src/@types/engine/selection/SelectionRefBase';
import type { DrivenSelectionRow } from '../../../../src/@types/engine/DrivenSelectionRow';
import type { PlacedRow } from '../../../../src/@types/engine/selection/PlacedRow';
import type { SelectionRowBase } from '../../../../src/@types/engine/selection/SelectionRowBase';

const POSE_ID: TransientBodyId = 'transient:satellite-25544';
const REF: SelectionRefBase = { type: 'satellite', noradId: 25544 };
const AT = CONST_J2000 + 3;
const PLACED: Vec3 = [1e-5, 2e-5, 3e-5];
const base = deriveBodyStates(AT);

const movingRow = (positionMpc: Vec3, poseId: TransientBodyId = POSE_ID): SelectionRowBase =>
  fake<DrivenSelectionRow & PlacedRow>({
    type: 'satellite',
    positionMpc,
    driver: {
      poseId,
      boundingRadiusM: 50,
      footprintRadiusM: 50_000,
      groundRadiusM: null,
      standoffRadii: 2,
      placedEachFrame: true,
    },
  });

const kindRow = (extracted: SelectionRowBase | null) => {
  const extractRow = vi.fn((_ref: SelectionRefBase, _simDays: number) => extracted);
  return { row: fake<SelectionKindRow>({ type: 'satellite', extractRow }), extractRow };
};

describe('placeLiveSelection', () => {
  it('returns the same Map when no slot is placed each frame', () => {
    const earth = asSceneBodyId('earth');
    const bodyRow = fake<DrivenSelectionRow>({
      type: 'body',
      driver: { poseId: earth, boundingRadiusM: 1, footprintRadiusM: 1, groundRadiusM: 1 },
    });
    const { row } = kindRow(movingRow(PLACED));
    const out = placeLiveSelection(
      base,
      [{ ref: { type: 'body', id: earth }, row: bodyRow }],
      [row],
      AT,
    );
    expect(out).toBe(base);
  });

  it('does not place a row that only followsSimClock', () => {
    const clockOnly = fake<DrivenSelectionRow>({
      type: 'satellite',
      driver: { poseId: POSE_ID, followsSimClock: true },
    });
    const { row } = kindRow(movingRow(PLACED));
    expect(placeLiveSelection(base, [{ ref: REF, row: clockOnly }], [row], AT)).toBe(base);
  });

  it('places a placedEachFrame focus row under its poseId at simDays', () => {
    const { row, extractRow } = kindRow(movingRow(PLACED));
    const out = placeLiveSelection(
      base,
      [
        { ref: null, row: null },
        { ref: REF, row: movingRow([0, 0, 0]) },
      ],
      [row],
      AT,
    );
    expect(extractRow).toHaveBeenCalledWith(REF, AT);
    expect(out.get(POSE_ID)!.positionMpc).toEqual(PLACED);
    expect(base.has(POSE_ID)).toBe(false);
  });

  it('leaves out a ref whose extractRow returns null', () => {
    const { row } = kindRow(null);
    const out = placeLiveSelection(base, [{ ref: REF, row: movingRow(PLACED) }], [row], AT);
    expect(out.has(POSE_ID)).toBe(false);
  });

  it('places select and focus of the same ref once', () => {
    const { row, extractRow } = kindRow(movingRow(PLACED));
    const slot = { ref: REF, row: movingRow(PLACED) };
    placeLiveSelection(base, [slot, slot], [row], AT);
    expect(extractRow).toHaveBeenCalledTimes(1);
  });

  it("keys the position under the extracted row's poseId, not the stored one", () => {
    const otherId: TransientBodyId = 'transient:satellite-99999';
    const { row } = kindRow(movingRow(PLACED, otherId));
    const out = placeLiveSelection(base, [{ ref: REF, row: movingRow([0, 0, 0]) }], [row], AT);
    expect(out.get(otherId)!.positionMpc).toEqual(PLACED);
    expect(out.has(POSE_ID)).toBe(false);
  });
});
