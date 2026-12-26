/**
 * The transmittance and multi-scatter LUTs bake on first show, in the encoder of the encode
 * that reads them: nothing at create, only bodies an encode asks for, and once per body.
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../../src/services/gpu/ready';
import { createAtmosphereRenderer } from '../../../../../../src/layers/body/atmosphere/render/atmosphereRenderer';
import { ensureAtmosphereBaked } from '../../../../../../src/layers/body/atmosphere/render/encode/ensureAtmosphereBaked';

async function build() {
  const device = fakeGpuDevice();
  const created = createAtmosphereRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(created.pipelines).filter((spec) => spec !== undefined));
  return { device, atmosphere: ready(device, created)! };
}

const bakePasses = (device: ReturnType<typeof fakeGpuDevice>) =>
  device.calls.passes.filter((p) => p.kind === 'compute');

describe('ensureAtmosphereBaked', () => {
  it('encodes no bake at create', async () => {
    const { device } = await build();
    expect(bakePasses(device)).toHaveLength(0);
    expect(device.calls.submits).toHaveLength(0);
  });

  it('the first encode for a body bakes that body only: transmittance, then multi-scatter', async () => {
    const { device, atmosphere } = await build();

    ensureAtmosphereBaked(device.createCommandEncoder(), atmosphere, 'earth');

    expect(bakePasses(device).map((p) => (p.descriptor as GPUComputePassDescriptor).label)).toEqual(
      ['atmosphere-transmittance-pass', 'atmosphere-multiscatter-pass'],
    );
    expect([...atmosphere.resources.bodies.cache.keys()]).toEqual(['earth']);
  });

  it('a later encode does not bake it again, and another body bakes its own', async () => {
    const { device, atmosphere } = await build();
    const encoder = device.createCommandEncoder();

    ensureAtmosphereBaked(encoder, atmosphere, 'earth');
    ensureAtmosphereBaked(encoder, atmosphere, 'earth');
    expect(bakePasses(device)).toHaveLength(2);

    ensureAtmosphereBaked(encoder, atmosphere, 'mars');
    expect(bakePasses(device)).toHaveLength(4);
  });
});
