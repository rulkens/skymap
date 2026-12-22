import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import type { BandSeed } from '../../../../../../src/layers/aurora/band/@types/BandSeed';
import { createBandBakeRenderer } from '../../../../../../src/layers/aurora/bandBake/render/bandBakeRenderer';
import { bakeAuroraBand } from '../../../../../../src/layers/aurora/bandBake/render/jobs/bakeAuroraBand';

const SEED: BandSeed = {
  points: new Float32Array(8),
  attributes: new Float32Array(16),
  vortices: new Float32Array(4),
  seed: 1,
  fluidSteps: 1,
  fluidShear: 0.5,
  fluidPerturbation: 0.1,
  narrowCells: 1,
  shearSpeed: 0.05,
  stepsPerStage: 1,
};

/** A fake device that knows which of its buffers and textures are not destroyed yet. */
function trackedDevice() {
  const device = fakeGpuDevice();
  const live = new Set<string>();
  const track = <D extends { label?: string }, T extends { destroy(): void }>(
    create: (descriptor: D) => T,
  ) => {
    return (descriptor: D): T => {
      const made = create(descriptor);
      live.add(descriptor.label!);
      made.destroy = () => void live.delete(descriptor.label!);
      return made;
    };
  };
  Object.assign(device, {
    createBuffer: track(device.createBuffer.bind(device)),
    createTexture: track(device.createTexture.bind(device)),
  });
  return { device, live };
}

describe('the band bake’s GPU memory', () => {
  it('holds only the band it hands over once it is done', async () => {
    const { device, live } = trackedDevice();
    const renderer = createBandBakeRenderer(device);
    const standing = [...live];

    await bakeAuroraBand(renderer, SEED, 100);

    expect([...live].filter((label) => !standing.includes(label)).sort()).toEqual([
      'aurora-band-field',
      'aurora-band-footprint',
      'aurora-band-line-attributes',
      'aurora-band-line-points',
    ]);
  });

  it('stops between stages when aborted, and keeps nothing of that bake', async () => {
    const { device, live } = trackedDevice();
    const renderer = createBandBakeRenderer(device);
    const standing = [...live];
    const stop = new AbortController();
    device.queue.onSubmittedWorkDone = async () => {
      if (device.calls.submits.length === 3) stop.abort();
      return undefined;
    };

    await expect(bakeAuroraBand(renderer, SEED, 100, stop.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });

    expect(device.calls.submits).toHaveLength(3);
    expect([...live]).toEqual(standing);
  });
});
