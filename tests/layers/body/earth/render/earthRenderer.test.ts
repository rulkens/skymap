/**
 * earthRenderer construction + structural tests. Pins the `Renderer` contract (non-empty `label`,
 * `destroy`), the method surface (`setTexture` / `draw` arity), and that `targetFormat` reaches the
 * pipeline colour target.
 */

import { describe, it, expect, vi } from 'vitest';
import { withCompiledPipelines } from '../../../../helpers/gpu/withCompiledPipelines';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createEarthRenderer } from '../../../../../src/layers/body/earth/render/earthRenderer';
import { mipLevelCount } from '../../../../../src/services/gpu/lib/generateMipChain';

const isEarth = (d: GPURenderPipelineDescriptor) => d.label?.startsWith('earth-pipeline');

describe('createEarthRenderer', () => {
  it('setMap and draw are callable with the right arity', async () => {
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createEarthRenderer(device, 'rgba16float', 'depth32float', false, {}),
    );

    expect(typeof renderer.setMap).toBe('function');
    expect(renderer.setMap.length).toBe(2);
    expect(typeof renderer.draw).toBe('function');
    expect(renderer.draw.length).toBe(3);

    const bitmap = { width: 4, height: 2 } as unknown as ImageBitmap;
    await expect(renderer.setMap('surface', bitmap)).resolves.toBeUndefined();

    await expect(renderer.setMap('material', bitmap)).resolves.toBeUndefined();

    // draw writes the EarthSurfaceUniforms record and records the indexed draw.
    const { pass, commands } = fakeRenderPass(device);
    expect(() => renderer.draw(pass, new Float32Array(28), false)).not.toThrow();
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
  });

  it('bakes the given targetFormat into the pipeline colour target', async () => {
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createEarthRenderer(device, 'rgba16float', 'depth32float', false, {}),
    );
    const renderPipelines = device.calls.createRenderPipelineAsync.filter(isEarth);
    // The pair differs only in cull mode: back, and front for a mirrored capture face.
    expect(renderPipelines.map((d) => d.primitive!.cullMode)).toEqual(['back', 'front']);
    const target = Array.from(renderPipelines[0]!.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
  });

  // An unpassed override silently gives phones the 16-load horizon lookup.
  it('passes the horizon constants to both pipelines', async () => {
    const device = fakeGpuDevice();
    const constants = { HORIZON_SKY: 0 };
    await withCompiledPipelines(
      device,
      createEarthRenderer(device, 'rgba16float', 'depth32float', false, constants),
    );
    const renderPipelines = device.calls.createRenderPipelineAsync.filter(isEarth);
    expect(renderPipelines.map((d) => d.fragment!.constants)).toEqual([constants, constants]);
  });

  it('setMap sizes the Earth texture with a full mip chain and runs the downsample passes', async () => {
    // The lit Earth consumes a mip chain (mipmapFilter linear) so it stops shimmering toward the
    // sub-pixel glint handoff: setTexture sizes the texture with mipLevelCount(w,h) levels, keeps
    // RENDER_ATTACHMENT (generateMipChain's per-level passes), and submits a downsample command buffer.
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createEarthRenderer(device, 'rgba16float', 'depth32float', false, {}),
    );
    const bitmap = { width: 8, height: 4 } as unknown as ImageBitmap;
    await renderer.setMap('surface', bitmap);
    const earthTex = device.calls.createTexture.find(
      (t) => Array.isArray(t.size) && t.size[0] === 8,
    );
    expect(earthTex).toBeDefined();
    expect(earthTex!.mipLevelCount).toBe(mipLevelCount(8, 4));
    expect((earthTex!.usage & GPUTextureUsage.RENDER_ATTACHMENT) !== 0).toBe(true);
    expect(device.calls.submits.length).toBeGreaterThan(0);
    const earthSampler = device.calls.createSampler.find((d) => d?.mipmapFilter === 'linear');
    expect(earthSampler).toBeDefined();
  });

  // Earth's maps are ~270 MB at medium: release must free them once the camera leaves.
  it('clearMap destroys the committed map and falls back to the placeholder', async () => {
    const device = fakeGpuDevice();
    const createTexture = vi.spyOn(device, 'createTexture');
    const renderer = await withCompiledPipelines(
      device,
      createEarthRenderer(device, 'rgba16float', 'depth32float', false, {}),
    );
    await renderer.setMap('surface', { width: 4, height: 2 } as unknown as ImageBitmap);

    const textureLabelled = (label: string) =>
      createTexture.mock.results.map((r) => r.value).find((t) => t.label === label)!;
    const committed = vi.spyOn(textureLabelled('earth-surface'), 'destroy');
    const placeholder = textureLabelled('earth-placeholder-surface');
    const placeholderDestroy = vi.spyOn(placeholder, 'destroy');
    const placeholderView = vi.spyOn(placeholder, 'createView');

    renderer.clearMap('surface');

    expect(committed).toHaveBeenCalledOnce();
    expect(placeholderDestroy).not.toHaveBeenCalled();
    renderer.getMapView('surface');
    expect(placeholderView).toHaveBeenCalled();
  });
});
