import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import type { Renderer } from '../../../src/@types/rendering/Renderer';
import { destroyRenderer } from '../../../src/services/gpu/destroyRenderer';

describe('destroyRenderer', () => {
  it('destroys every GPU object reachable through records, arrays and Maps, once, never the device', () => {
    const device = fakeGpuDevice();
    const destroy = vi.fn();
    const make = () => ({ destroy });
    const shared = make();
    const device_destroy = vi.spyOn(device, 'destroy');
    destroyRenderer({
      label: 'r',
      device,
      pipelines: {},
      resources: {
        a: shared,
        again: shared,
        nested: { list: [make(), make()], byId: new Map([['x', { buf: make() }]]) },
        scalar: 3,
        none: null,
      },
    } as unknown as Renderer);
    expect(destroy).toHaveBeenCalledTimes(4);
    expect(device_destroy).not.toHaveBeenCalled();
  });
});
