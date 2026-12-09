import { describe, expect, it } from 'vitest';
import { parseViewParam } from '../../../../../../../tools/galaxy-renderer/src/engine/camera/utils/parseViewParam';

describe('parseViewParam', () => {
  it('reads three or six numbers and rejects anything else', () => {
    expect(parseViewParam('?view=0.5,1.05,31')).toEqual({
      az: 0.5,
      el: 1.05,
      dist: 31,
      target: [0, 0, 0],
    });
    expect(parseViewParam('?probeReadback&view=1,-0.2,8,1,2,3')?.target).toEqual([1, 2, 3]);
    expect(parseViewParam('')).toBeNull();
    expect(parseViewParam('?view=1,2')).toBeNull();
    expect(parseViewParam('?view=1,2,3,4')).toBeNull();
    expect(parseViewParam('?view=1,2,x')).toBeNull();
    expect(parseViewParam('?view=1,,3')).toBeNull();
    expect(parseViewParam('?view=1,2,Infinity')).toBeNull();
  });
});
