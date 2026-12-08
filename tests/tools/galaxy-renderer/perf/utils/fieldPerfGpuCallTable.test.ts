import { describe, expect, it } from 'vitest';
import type { FieldPerfRow } from '../../../../../tools/galaxy-renderer/@types/perf/FieldPerfRow';
import { fieldPerfGpuCallTable } from '../../../../../tools/galaxy-renderer/perf/utils/fieldPerfGpuCallTable';

const row: FieldPerfRow = {
  pose: 'close',
  total: 0,
  drops: { field: 0, young: 0, dustMap: 0, dig: 0, shells: 0 },
  fieldOff: 0,
  totalLast: 0,
  counts: {
    rest: { 'render:galaxy:fieldPass': 1, 'compute:place:dust': 0.5, submit: 1 },
    moving: { 'compute:place:dust': 1, 'compute:ringReduce': 0.25, 'render:bloom': 2 },
  },
};

describe('fieldPerfGpuCallTable', () => {
  it('sums only the compute passes, lists each compute label once, and reads a missing submit as 0', () => {
    expect(fieldPerfGpuCallTable([row])).toEqual([
      {
        pose: 'close',
        'compute/frame rest': 0.5,
        'compute/frame moving': 1.25,
        'submit/frame rest': 1,
        'submit/frame moving': 0,
        'compute labels': 'compute:place:dust compute:ringReduce',
      },
    ]);
  });
});
