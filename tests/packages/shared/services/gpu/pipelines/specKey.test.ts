import { describe, expect, it } from 'vitest';
import { specKey } from '../../../../../../packages/shared/src/services/gpu/pipelines/specKey';

describe('specKey', () => {
  it('is equal for equal content built separately, whatever the key order', () => {
    const a = { label: 'p', size: [1, 2], nested: { x: 1, y: 'z' }, gone: undefined };
    const b = { nested: { y: 'z', x: 1 }, size: [1, 2], label: 'p' };
    expect(specKey(a)).toBe(specKey(b));
  });

  it('differs when any field, array order or type differs', () => {
    const base = { label: 'p', n: 1, list: [1, 2] };
    expect(specKey({ ...base, n: 2 })).not.toBe(specKey(base));
    expect(specKey({ ...base, list: [2, 1] })).not.toBe(specKey(base));
    expect(specKey({ ...base, n: '1' })).not.toBe(specKey(base));
  });

  it('gives a rebuilt shader source the id of the same code, and another code another id', () => {
    const one = { module: { label: 'm', code: 'fn a() {}' } };
    const again = { module: { label: 'm', code: 'fn a() {}' } };
    const other = { module: { label: 'm', code: 'fn b() {}' } };
    expect(specKey(one)).toBe(specKey(again));
    expect(specKey(one)).not.toBe(specKey(other));
  });

  it('computes a spec object once', () => {
    const spec = { label: 'p', list: [1] };
    const first = specKey(spec);
    spec.list.push(2);
    expect(specKey(spec)).toBe(first);
  });
});
