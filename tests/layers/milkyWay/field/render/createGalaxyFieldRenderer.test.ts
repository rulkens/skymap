import { describe, expect, it } from 'vitest';
import { createGalaxyFieldRenderer } from '../../../../../src/layers/milkyWay/field/render/createGalaxyFieldRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';

describe('createGalaxyFieldRenderer', () => {
  it('compiles every pipeline through the async path, with bind groups the fake accepts', async () => {
    const device = fakeGpuDevice();
    const renderer = await createGalaxyFieldRenderer(device, {
      hdrFormat: 'rgba16float',
      dustMapFormat: 'rgba16float',
    });
    expect(device.calls.createRenderPipeline).toEqual([]);
    expect(device.calls.createComputePipeline).toEqual([]);
    // 7 field + 2 present overlays + bubbles = 10 render; 3 bakes + the ISM chain's kernels = compute.
    expect(device.calls.createRenderPipelineAsync).toHaveLength(10);
    expect(device.calls.createComputePipelineAsync.length).toBeGreaterThan(3);
    renderer.dispose();
  });
});
