import { describe, expect, it } from 'vitest';
import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import CONSTELLATION_FRAGMENT from '../../../../../../src/services/gpu/shaders/constellations/fragment.wesl?static';
import CUBE_BLIT from '../../../../../../src/services/gpu/shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';

const LAYOUT = bindGroupLayoutOf(CUBE_BLIT, 0);

function fakeDevice() {
  const made: GPUBindGroupDescriptor[] = [];
  const device = {
    createBindGroupLayout: () => ({}),
    createBindGroup: (descriptor: GPUBindGroupDescriptor) => {
      made.push(descriptor);
      return {};
    },
  } as unknown as GPUDevice;
  return { device, made };
}

/** Fresh objects per test: the group cache is keyed on resource identity. */
function resources() {
  return {
    buffer: { usage: 0, size: 16 } as unknown as GPUBuffer,
    view: {} as GPUTextureView,
    sampler: {} as GPUSampler,
  };
}

describe('bindGroup', () => {
  it('binds each resource at its variable binding and reuses the group for the same resources', () => {
    const { device, made } = fakeDevice();
    const { buffer, view, sampler } = resources();
    const a = bindGroup(device, LAYOUT, { blit: buffer, skyCube: view, skySampler: sampler });
    const b = bindGroup(device, LAYOUT, { skySampler: sampler, skyCube: view, blit: buffer });
    expect(b).toBe(a);
    expect(made).toHaveLength(1);
    expect(made[0]!.entries).toEqual([
      { binding: 0, resource: { buffer } },
      { binding: 1, resource: view },
      { binding: 2, resource: sampler },
    ]);
  });

  it('makes a new group when a resource is replaced', () => {
    const { device, made } = fakeDevice();
    const { buffer, view, sampler } = resources();
    bindGroup(device, LAYOUT, { blit: buffer, skyCube: view, skySampler: sampler });
    bindGroup(device, LAYOUT, { blit: buffer, skyCube: {} as GPUTextureView, skySampler: sampler });
    expect(made).toHaveLength(2);
  });

  it('is a type error to leave out, add or mistype a resource', () => {
    const { device } = fakeDevice();
    const { buffer, view, sampler } = resources();
    const ok = { blit: buffer, skyCube: view, skySampler: sampler };
    const { skySampler: _left, ...missing } = ok;
    const calls = [
      // @ts-expect-error skySampler is missing
      () => bindGroup(device, LAYOUT, missing),
      // @ts-expect-error `extra` is not a variable of the shader
      () => bindGroup(device, LAYOUT, { ...ok, extra: view }),
      // @ts-expect-error a sampler cannot feed a texture variable
      () => bindGroup(device, LAYOUT, { ...ok, skyCube: sampler }),
      // @ts-expect-error a texture view cannot feed a sampler variable
      () => bindGroup(device, LAYOUT, { ...ok, skySampler: view }),
      // @ts-expect-error `sampleType` is a texture override, not a uniform one
      () => bindGroupLayoutOf(CUBE_BLIT, 0, { blit: { sampleType: 'float' } }),
      // @ts-expect-error the shader has no group 3
      () => bindGroupLayoutOf(CUBE_BLIT, 3),
    ];
    expect(calls).toHaveLength(6);
  });

  it('types each group of a multi-group shader by its own variables', () => {
    const { device } = fakeDevice();
    const { buffer } = resources();
    const camera = bindGroupLayoutOf(CONSTELLATION_FRAGMENT, 0);
    const fade = bindGroupLayoutOf(CONSTELLATION_FRAGMENT, 1);
    const calls = [
      () => bindGroup(device, camera, { uniforms: buffer }),
      () => bindGroup(device, fade, { fade: buffer }),
      // @ts-expect-error `fade` belongs to group 1, not group 0
      () => bindGroup(device, camera, { uniforms: buffer, fade: buffer }),
      // @ts-expect-error `uniforms` belongs to group 0, not group 1
      () => bindGroup(device, fade, { fade: buffer, uniforms: buffer }),
    ];
    expect(calls).toHaveLength(4);
  });
});
