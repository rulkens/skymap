import { describe, expect, it } from 'vitest';

import { createStorageBindGroupLayout } from '../../../../src/utils/gpu/createStorageBindGroupLayout';

describe('createStorageBindGroupLayout', () => {
  it('declares one compute storage entry per slot, at that slot', () => {
    const descriptors: GPUBindGroupLayoutDescriptor[] = [];
    const device = {
      createBindGroupLayout: (descriptor: GPUBindGroupLayoutDescriptor) => {
        descriptors.push(descriptor);
        return {} as GPUBindGroupLayout;
      },
    } as Pick<GPUDevice, 'createBindGroupLayout'> as GPUDevice;
    createStorageBindGroupLayout(device, 'layout', [3, 5]);
    expect(descriptors).toEqual([
      {
        label: 'layout',
        entries: [3, 5].map((binding) => ({
          binding,
          visibility: GPUShaderStage.COMPUTE,
          buffer: { type: 'storage' },
        })),
      },
    ]);
  });
});
