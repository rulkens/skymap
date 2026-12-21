import { expect, it } from 'vitest';
import { transferablesOf } from '../../../src/services/taskPool/transferablesOf';

it('transferablesOf lists each typed-array buffer once, including shared views of one buffer', () => {
  const shared = new ArrayBuffer(16);
  const other = new Float32Array(4);
  const result = transferablesOf({
    a: new Uint8Array(shared, 0, 8),
    nested: [new Float64Array(shared, 8, 1), { b: other }],
    n: 3,
  });
  expect(result).toHaveLength(2);
  expect(new Set(result)).toEqual(new Set([shared, other.buffer]));
});
