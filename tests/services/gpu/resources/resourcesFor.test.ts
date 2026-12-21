import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { destroyRenderer } from '../../../../src/services/gpu/destroyRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { keyed } from '../../../../src/services/gpu/resources/keyed';
import { resourcesFor } from '../../../../src/services/gpu/resources/resourcesFor';
import { uniformBuffer } from '../../../../src/services/gpu/resources/uniformBuffer';

function build() {
  const device = fakeGpuDevice();
  const renderer = createRenderer(
    device,
    rendererDef({
      label: 'k',
      pipelines: {},
      resources: { bodies: keyed((id) => ({ ubo: uniformBuffer(16) })) },
    }),
  );
  return { device, renderer };
}

describe('keyed resources', () => {
  it('creates nothing at create, and each key once on its first resourcesFor', () => {
    const { device, renderer } = build();
    expect(device.calls.createBuffer).toHaveLength(0);
    const mars = resourcesFor(device, renderer.resources.bodies, 'mars');
    expect(resourcesFor(device, renderer.resources.bodies, 'mars')).toBe(mars);
    expect(resourcesFor(device, renderer.resources.bodies, 'moon')).not.toBe(mars);
    expect(device.calls.createBuffer.map((d) => d.label)).toEqual([
      'k.bodies[mars].ubo',
      'k.bodies[moon].ubo',
    ]);
  });

  it('destroyRenderer frees every materialised key', () => {
    const { device, renderer } = build();
    const a = resourcesFor(device, renderer.resources.bodies, 'a').ubo;
    const b = resourcesFor(device, renderer.resources.bodies, 'b').ubo;
    const destroys = [a, b].map((buffer) => vi.spyOn(buffer, 'destroy'));
    destroyRenderer(renderer);
    for (const destroy of destroys) expect(destroy).toHaveBeenCalledTimes(1);
  });
});
