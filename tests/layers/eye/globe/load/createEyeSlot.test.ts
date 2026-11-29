/**
 * The eye slot's lifecycle with a fake fetch and a fake renderer: commit builds the renderer once,
 * release destroys it and closes the maps, and a failed fetch is the slot's error state with no
 * renderer built.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEyeSlot } from '../../../../../src/layers/eye/globe/load/createEyeSlot';

const eyeFetcher = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/layers/eye/globe/load/eyeFetcher', () => ({ eyeFetcher }));
const createEyeRenderer = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/layers/eye/globe/render/createEyeRenderer', () => ({
  createEyeRenderer,
}));

const OPTIONS = {
  colorFormat: 'rgba16float',
  depthFormat: 'depth32float',
  sampleCount: 1,
  reversedZ: true,
} as const;

const assets = () => ({
  geometry: { marker: 'geometry' },
  maps: { iris: { close: vi.fn() }, sclera: { close: vi.fn() } },
  retinaMaterial: { marker: 'retina material' },
  blueNoiseMask: new ArrayBuffer(1),
  retinaOct: { marker: 'retina oct' },
  nerveSheathChart: { marker: 'nerve sheath chart' },
});

beforeEach(() => {
  eyeFetcher.mockReset();
  createEyeRenderer.mockReset();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('createEyeSlot', () => {
  it('builds the renderer once on commit and destroys it, closing the maps, on release', async () => {
    const fetched = assets();
    const renderer = { destroy: vi.fn() };
    eyeFetcher.mockResolvedValue(fetched);
    createEyeRenderer.mockReturnValue(renderer);
    const device = {} as GPUDevice;
    const requestRender = vi.fn();
    const eye = createEyeSlot(device, OPTIONS, requestRender);

    expect(eye.renderer()).toBeNull();
    await eye.slot.load();
    expect(createEyeRenderer).toHaveBeenCalledExactlyOnceWith(
      device,
      OPTIONS,
      fetched.geometry,
      fetched.maps,
      fetched.retinaMaterial,
      fetched.blueNoiseMask,
      fetched.retinaOct,
      fetched.nerveSheathChart,
      requestRender,
    );
    expect(eye.renderer()).toBe(renderer);
    expect(eye.slot.current()).toBe(fetched);
    expect(fetched.maps.iris.close).not.toHaveBeenCalled();

    eye.slot.release();
    expect(renderer.destroy).toHaveBeenCalledOnce();
    expect(eye.renderer()).toBeNull();
    expect(fetched.maps.iris.close).toHaveBeenCalledOnce();
    expect(fetched.maps.sclera.close).toHaveBeenCalledOnce();
  });

  it('surfaces a failed fetch as the slot error and builds nothing', async () => {
    eyeFetcher.mockRejectedValue(Object.assign(new Error('HTTP 404'), { status: 404 }));
    const eye = createEyeSlot({} as GPUDevice, OPTIONS, () => {});
    await eye.slot.load();
    expect(eye.slot.state().kind).toBe('error');
    expect(createEyeRenderer).not.toHaveBeenCalled();
    expect(eye.renderer()).toBeNull();
  });

  it('closes the maps of a fetch that lands after a release', async () => {
    const late = assets();
    let resolveFetch!: (value: unknown) => void;
    eyeFetcher.mockReturnValue(new Promise((r) => (resolveFetch = r)));
    const eye = createEyeSlot({} as GPUDevice, OPTIONS, () => {});
    const loading = eye.slot.load();
    eye.slot.release();
    resolveFetch(late);
    await loading;
    expect(createEyeRenderer).not.toHaveBeenCalled();
    expect(late.maps.iris.close).toHaveBeenCalledOnce();
  });
});
