/**
 * The binding decides whether a star draw sees the dust at all: the row only where the step
 * samples it, the τ = 0 placeholder everywhere else, and one kRgb write per change of the law.
 */
import { describe, expect, it, vi } from 'vitest';

import { createExtinctionBinding } from '../../../../src/services/gpu/lib/createExtinctionBinding';
import { EXTINCTION_TARGET_ID } from '../../../../src/data/rendering/extinctionTarget';
import type { SlabView } from '../../../../src/@types/engine/frame/SlabView';
import { dustExtinctionRgb } from '../../../../src/utils/rendering/dustExtinctionRgb';
import { stretchExtinctionChroma } from '../../../../src/utils/rendering/stretchExtinctionChroma';

const PLACEHOLDER_VIEW = { label: 'placeholder' } as unknown as GPUTextureView;
const ROW_VIEW = { label: 'row' } as unknown as GPUTextureView;

function setup() {
  const device = {
    createBindGroupLayout: vi.fn(() => ({})),
    createTexture: vi.fn(() => ({ createView: () => PLACEHOLDER_VIEW, destroy: vi.fn() })),
    createBuffer: vi.fn(() => ({ destroy: vi.fn() })),
    createBindGroup: vi.fn((desc: GPUBindGroupDescriptor) => ({
      row: [...desc.entries][0]!.resource,
    })),
    queue: { writeBuffer: vi.fn() },
  } as unknown as GPUDevice;
  return { device, binding: createExtinctionBinding(device, 'test') };
}

const LAW = { rv: 3.1, redness: 1 };

const view = (sampledColour?: SlabView['sampledColour']) => ({ sampledColour }) as SlabView;

describe('createExtinctionBinding', () => {
  it('binds the row only where the step samples it and it was written', () => {
    const { binding } = setup();
    const sampled = view((row) => (row === EXTINCTION_TARGET_ID ? ROW_VIEW : null));
    expect(binding.bindGroupFor(sampled, LAW)).toEqual({ row: ROW_VIEW });
    expect(
      binding.bindGroupFor(
        view(() => null),
        LAW,
      ),
    ).toEqual({ row: PLACEHOLDER_VIEW });
    expect(binding.bindGroupFor(view(), LAW)).toEqual({ row: PLACEHOLDER_VIEW });
  });

  it('builds one group per row view and writes kRgb once per R_V', () => {
    const { device, binding } = setup();
    for (const rv of [3.1, 3.1, 5, 5]) binding.bindGroupFor(view(), { ...LAW, rv });
    expect(device.createBindGroup).toHaveBeenCalledTimes(1);
    expect(device.queue.writeBuffer).toHaveBeenCalledTimes(2);
  });

  it('rewrites kRgb with the stretched law when only redness moves', () => {
    const { device, binding } = setup();
    binding.bindGroupFor(view(), LAW);
    binding.bindGroupFor(view(), { ...LAW, redness: 2 });
    const write = vi.mocked(device.queue.writeBuffer);
    expect(write).toHaveBeenCalledTimes(2);
    const expected = [...stretchExtinctionChroma(dustExtinctionRgb(3.1), 2), 0].map(Math.fround);
    expect([...(write.mock.calls[1]![2] as Float32Array)]).toEqual(expected);
  });
});
