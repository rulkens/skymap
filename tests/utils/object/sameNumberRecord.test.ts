import { expect, it } from 'vitest';
import { sameNumberRecord } from '../../../src/utils/object/sameNumberRecord';

it('compares values key by key, so a fresh record of the same look is the same', () => {
  expect(sameNumberRecord({ A: 1, B: 2 }, { B: 2, A: 1 })).toBe(true);
  expect(sameNumberRecord({ A: 1, B: 2 }, { A: 1, B: 3 })).toBe(false);
  expect(sameNumberRecord({ A: 1 }, { A: 1, B: 2 })).toBe(false);
  expect(sameNumberRecord(undefined, undefined)).toBe(true);
  expect(sameNumberRecord({}, undefined)).toBe(false);
});
