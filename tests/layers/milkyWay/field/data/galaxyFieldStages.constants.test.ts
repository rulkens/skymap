/**
 * `runFieldStages` trusts the table's order: an after-edge must point at an earlier row, and a
 * sync row never waits on a step row (sync runs first, so it would read a stale token). Nothing
 * else checks the real table without a GPU device; this does.
 */
import { describe, expect, it } from 'vitest';

import { GALAXY_FIELD_STAGES } from '../../../../../src/layers/milkyWay/field/data/galaxyFieldStages.constants';

describe('GALAXY_FIELD_STAGES', () => {
  it('names every row exactly once', () => {
    const names = GALAXY_FIELD_STAGES.map((stage) => stage.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('points every after-edge at an earlier row', () => {
    GALAXY_FIELD_STAGES.forEach((stage, index) => {
      const earlier = GALAXY_FIELD_STAGES.slice(0, index).map((row) => row.name);
      for (const dep of stage.after) expect(earlier, `${stage.name} after ${dep}`).toContain(dep);
    });
  });

  it('never makes a sync row wait on a step row', () => {
    for (const stage of GALAXY_FIELD_STAGES.filter((row) => row.phase === 'sync')) {
      for (const dep of stage.after) {
        expect(GALAXY_FIELD_STAGES.find((row) => row.name === dep)?.phase).toBe('sync');
      }
    }
  });
});
