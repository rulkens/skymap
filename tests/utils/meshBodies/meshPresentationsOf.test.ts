import { fake } from '../../helpers/fake';
import { describe, it, expect } from 'vitest';
import { meshPresentationsOf } from '../../../src/utils/meshBodies/meshPresentationsOf';
import type { LayerBody } from '../../../src/@types/engine/layer/LayerBody';

const PLAIN = fake<LayerBody>({ body: { id: 'rock', resolvePx: 16 } });
const SHAPED = fake<LayerBody>({
  body: { id: 'moonlet', resolvePx: 3 },
  shapeModel: { meshKey: 'moonlet', boundingRadiusM: 1200, tierCeiling: 'medium' },
});
const MESH = fake<LayerBody>({
  body: { id: 'probe', meshKey: 'probe-hull', boundingRadiusM: 2, resolvePx: 3 },
});

describe('meshPresentationsOf', () => {
  // Order is load-bearing: slot keys and queue ties follow it.
  it('lists mesh bodies, then shape-model bodies, and skips plain rows', () => {
    const rows = meshPresentationsOf([SHAPED, PLAIN, MESH]);
    expect(rows.map((row) => row.id)).toEqual(['probe', 'moonlet']);
    expect(rows[1]).toEqual({
      id: 'moonlet',
      meshKey: 'moonlet',
      boundingRadiusM: 1200,
      tierCeiling: 'medium',
      resolvePx: 3,
    });
  });
});
