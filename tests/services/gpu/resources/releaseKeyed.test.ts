import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { keyed } from '../../../../src/services/gpu/resources/keyed';
import { readbackBuffer } from '../../../../src/services/gpu/resources/readbackBuffer';
import { releaseKeyed } from '../../../../src/services/gpu/resources/releaseKeyed';
import { resourcesFor } from '../../../../src/services/gpu/resources/resourcesFor';

describe('releaseKeyed', () => {
  it('destroys every materialised key and lets the next resourcesFor make fresh ones', () => {
    const device = fakeGpuDevice();
    const renderer = createRenderer(
      device,
      rendererDef({
        label: 'k',
        pipelines: {},
        resources: { staging: keyed('k', (id) => ({ buffer: readbackBuffer(`rb-${id}`, 64) })) },
      }),
    );
    const first = resourcesFor(device, renderer.resources.staging, 'a').buffer;
    const destroy = vi.spyOn(first, 'destroy');
    releaseKeyed(renderer.resources.staging);
    expect(destroy).toHaveBeenCalledTimes(1);
    const again = resourcesFor(device, renderer.resources.staging, 'a').buffer;
    expect(again).not.toBe(first);
    expect(device.calls.createBuffer.map((d) => d.usage)).toEqual([
      GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
      GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    ]);
  });
});
