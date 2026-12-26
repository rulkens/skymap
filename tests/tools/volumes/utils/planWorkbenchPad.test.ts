import { describe, expect, it } from 'vitest';
import { planWorkbenchPad } from '../../../../tools/volumes/utils/planWorkbenchPad';

describe('planWorkbenchPad', () => {
  it('leaves an already valid grid and its origin alone', () => {
    const plan = planWorkbenchPad([96, 192, 16], [1, 2, 3], 0.75);
    expect(plan).toEqual({ paddedDims: [96, 192, 16], lowPad: [0, 0, 0], originMpc: [1, 2, 3] });
  });

  it('pads the real 2MRS export to 672 x 672 x 632 and moves the origin by the low pad', () => {
    const plan = planWorkbenchPad([624, 640, 632], [-222.5, -234.9, -251.4], 0.75);
    expect(plan.paddedDims).toEqual([672, 672, 632]);
    expect(plan.lowPad).toEqual([24, 16, 0]);
    expect(plan.originMpc[0]).toBeCloseTo(-222.5 - 18);
    expect(plan.originMpc[1]).toBeCloseTo(-234.9 - 12);
    expect(plan.originMpc[2]).toBe(-251.4);
  });

  it('puts the extra voxel of an odd pad on the high side', () => {
    // z 13 -> 16: pad 3, low 1, high 2.
    expect(planWorkbenchPad([96, 96, 13], [0, 0, 0], 1).lowPad).toEqual([0, 0, 1]);
  });
});
