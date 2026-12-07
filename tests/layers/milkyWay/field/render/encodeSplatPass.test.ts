/**
 * A direction-cache span of a short instance list can be empty. Its pass must
 * still open (the span at 0 clears the face) while the draw is skipped: Chrome
 * warns on a zero-instance draw.
 */
import { describe, expect, it } from 'vitest';

import { encodeSplatPass } from '../../../../../src/layers/milkyWay/field/render/encodeSplatPass';

function encode(instanceCount: number): { opened: number; draws: number[] } {
  const seen = { opened: 0, draws: [] as number[] };
  const enc = {
    beginRenderPass: () => {
      seen.opened++;
      return {
        setPipeline: () => {},
        setBindGroup: () => {},
        draw: (_vertices: number, instances: number) => seen.draws.push(instances),
        end: () => {},
      } as unknown as GPURenderPassEncoder;
    },
  } as unknown as GPUCommandEncoder;
  encodeSplatPass({
    enc,
    label: 'galaxy:fieldPass',
    targetView: {} as GPUTextureView,
    pipeline: {} as GPURenderPipeline,
    bindGroup: {} as GPUBindGroup,
    instanceCount,
  });
  return seen;
}

describe('encodeSplatPass', () => {
  it('opens the pass but issues no draw for an empty range', () => {
    expect(encode(0)).toEqual({ opened: 1, draws: [] });
    expect(encode(5)).toEqual({ opened: 1, draws: [5] });
  });
});
