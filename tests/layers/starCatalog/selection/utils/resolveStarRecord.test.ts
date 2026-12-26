import { describe, expect, it } from 'vitest';
import { residencyOf } from '../../../../fixtures/residencyOf';
import { resolveStarRecord } from '../../../../../src/layers/starCatalog/selection/utils/resolveStarRecord';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { hoistedStarOctree } from '../../../../fixtures/hoistedStarOctree';
import type { OctreeResidency } from '../../../../../src/@types/octree/OctreeResidency';
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';

/** No chunk resident. */
const NONE: OctreeResidency<StarColumns> = residencyOf();

const PC_TO_MPC = SCALE_UNITS.PC_TO_MPC;

describe('resolveStarRecord', () => {
  it('returns null for an out-of-range record index', () => {
    const { octree: cat } = hoistedStarOctree();
    // The ordinals past the index are chunk records, and no chunk is resident.
    expect(resolveStarRecord(cat, NONE, cat.recordCount)).toBeNull();
    expect(resolveStarRecord(cat, NONE, 10_000)).toBeNull();
  });

  it('resolves a record inside a resident chunk and returns null for the same ordinal once evicted', () => {
    const { octree, chunk } = hoistedStarOctree();
    // Ordinal 4: chunk 0's second star, (1.5, 1.5, 1.5) pc.
    const star = resolveStarRecord(octree, residencyOf(chunk), 4)!;
    expect(star.positionMpc[0]).toBeCloseTo(1.5 * PC_TO_MPC, 18);
    expect(star.absMag).toBe(6);
    expect(resolveStarRecord(octree, NONE, 4)).toBeNull();
  });

  it('a blob ordinal resolves to null', () => {
    const { octree } = hoistedStarOctree();
    expect(resolveStarRecord(octree, NONE, 0)).toBeNull();
    expect(resolveStarRecord(octree, NONE, 2)).toBeNull();
    // The hoisted star between the two blobs still resolves, at (6, 6, 6) pc.
    expect(resolveStarRecord(octree, NONE, 1)!.positionMpc[2]).toBeCloseTo(6 * PC_TO_MPC, 18);
  });
});
