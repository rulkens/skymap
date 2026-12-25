import { fake } from '../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import type { Renderer } from '../../../src/@types/rendering/Renderer';
import { destroyRenderer } from '../../../src/services/gpu/destroyRenderer';

describe('destroyRenderer', () => {
  it('destroys every GPU object reachable through records, arrays and Maps, once, never the device', () => {
    const device = fakeGpuDevice();
    const destroy = vi.fn();
    const make = () => fake<GPUBuffer>({ destroy });
    const shared = make();
    const device_destroy = vi.spyOn(device, 'destroy');
    destroyRenderer(
      fake<Renderer>({
        label: 'r',
        device,
        pipelines: {},
        resources: {
          a: shared,
          again: shared,
          mesh: { vertex: [make(), make()], index: make(), indexFormat: 'uint16', indexCount: 3 },
          keyed: { label: 'k', cache: new Map([['x', { buf: make() }]]) },
          slot: { label: 's', current: null },
        },
      }),
    );
    expect(destroy).toHaveBeenCalledTimes(5);
    expect(device_destroy).not.toHaveBeenCalled();
  });
});
