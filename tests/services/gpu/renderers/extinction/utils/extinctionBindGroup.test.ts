/** extinctionBindGroup: the row binds only where the step samples it, and kRgb is written only when it moves. */
import { describe, expect, it } from 'vitest';

import type { SlabView } from '../../../../../../src/@types/engine/frame/SlabView';
import { createExtinctionRenderer } from '../../../../../../src/services/gpu/renderers/extinction/render/extinctionRenderer';
import { extinctionBindGroup } from '../../../../../../src/services/gpu/renderers/extinction/utils/extinctionBindGroup';
import { dustExtinctionRgb } from '../../../../../../src/utils/rendering/dustExtinctionRgb';
import { stretchExtinctionChroma } from '../../../../../../src/utils/rendering/stretchExtinctionChroma';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';

const kRgbWrites = (device: ReturnType<typeof fakeGpuDevice>) =>
  device.calls.writeBuffer.filter((w) => (w.data as Float32Array).length === 4);

describe('extinctionBindGroup', () => {
  it('binds the sampled row where offered, else the placeholder', () => {
    const device = fakeGpuDevice();
    const extinction = createExtinctionRenderer(device, 'test');
    const row = {} as GPUTextureView;
    const law = { rv: 3.1, redness: 1 };
    extinctionBindGroup(extinction, { sampledColour: () => row } as unknown as SlabView, law);
    extinctionBindGroup(extinction, { sampledColour: () => null } as unknown as SlabView, law);
    const resources = device.calls.createBindGroup.map((d) =>
      [...d.entries].map((e) => e.resource),
    );
    expect(resources[0]).toContain(row);
    expect(resources[1]).not.toContain(row);
  });

  it('writes kRgb once per change, with the stretched law when only redness moves', () => {
    const device = fakeGpuDevice();
    const extinction = createExtinctionRenderer(device, 'test');
    const view = { sampledColour: () => null } as unknown as SlabView;
    extinctionBindGroup(extinction, view, { rv: 3.1, redness: 2 });
    extinctionBindGroup(extinction, view, { rv: 3.1, redness: 2 });
    expect(kRgbWrites(device)).toHaveLength(1);
    expect([...(kRgbWrites(device)[0]!.data as Float32Array)]).toEqual([
      ...stretchExtinctionChroma(dustExtinctionRgb(3.1), 2).map(Math.fround),
      0,
    ]);
    extinctionBindGroup(extinction, view, { rv: 3.1, redness: 1 });
    expect(kRgbWrites(device)).toHaveLength(2);
  });
});
