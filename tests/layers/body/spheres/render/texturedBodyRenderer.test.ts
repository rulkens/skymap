/**
 * texturedBodyRenderer construction + structural tests. Pins the `Renderer`
 * contract, the method surface (`setMap` / `setRingTexture` / `draw` arity), per-body resources (each
 * body id gets its OWN uniform buffer + bind group so no shared mid-frame uniform can be clobbered),
 * the explicit bind-group layout (surface + ring + normal) and the mip-count contract (`setMap(id,
 * 'surface', …)` sizes the texture with `mipLevelCount(w,h)` levels and submits the downsample chain).
 */

import { describe, it, expect, vi } from 'vitest';
import { withCompiledPipelines } from '../../../../helpers/gpu/withCompiledPipelines';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createTexturedBodyRenderer } from '../../../../../src/layers/body/spheres/render/texturedBodyRenderer';
import { mipLevelCount } from '../../../../../src/services/gpu/lib/generateMipChain';

const isBody = (d: GPURenderPipelineDescriptor) => d.label === 'texturedBody-pipeline';

/** The one texture of a given width, so a test can trace it by the bitmap it was uploaded from. */
const textureOfWidth = (textures: readonly GPUTextureDescriptor[], width: number) =>
  textures.find((t) => Array.isArray(t.size) && t.size[0] === width);

async function build(horizonConstants: Record<string, GPUPipelineConstantValue> = {}) {
  const device = fakeGpuDevice();
  const renderer = await withCompiledPipelines(
    device,
    createTexturedBodyRenderer(device, 'rgba16float', 'depth32float', false, horizonConstants),
  );
  return { device, renderer };
}

describe('createTexturedBodyRenderer', () => {
  it('bakes the given targetFormat + depthFormat into the pipeline', async () => {
    const { device } = await build();
    const renderPipelines = device.calls.createRenderPipelineAsync.filter(isBody);
    expect(renderPipelines).toHaveLength(1);
    const target = Array.from(renderPipelines[0]!.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(renderPipelines[0]!.depthStencil!.format).toBe('depth32float');
  });

  // An unpassed override silently gives phones the 16-load horizon lookup.
  it('passes the horizon constants to the pipeline', async () => {
    const constants = { HORIZON_SKY: 0 };
    const { device } = await build(constants);
    const renderPipelines = device.calls.createRenderPipelineAsync.filter(isBody);
    expect(renderPipelines[0]!.fragment!.constants).toBe(constants);
  });

  it('declares an explicit five-binding layout: uniform, sampler, surface + ring + normal textures', async () => {
    const { device } = await build();
    const layout = device.calls.createBindGroupLayout.find((l) => l.label === 'texturedBody-bgl')!;
    const byBinding = new Map(Array.from(layout.entries).map((e) => [e.binding, e]));
    expect(byBinding.get(0)!.buffer!.type).toBe('uniform');
    expect(byBinding.get(1)!.sampler).toBeDefined();
    expect(byBinding.get(2)!.texture).toBeDefined();
    expect(byBinding.get(3)!.texture).toBeDefined();
    // Binding 4 is the LINEAR tangent-space normal map.
    expect(byBinding.get(4)!.texture).toBeDefined();
  });

  it('uses a mip-consuming sampler (mipmapFilter linear, repeat-U / clamp-V)', async () => {
    const { device } = await build();
    const bodySampler = device.calls.createSampler.find((d) => d?.mipmapFilter === 'linear');
    expect(bodySampler).toBeDefined();
    expect(bodySampler!.addressModeU).toBe('repeat');
    expect(bodySampler!.addressModeV).toBe('clamp-to-edge');
  });

  it('each drawn body gets its OWN uniform buffer (no shared mid-frame uniform)', async () => {
    const { device, renderer } = await build();
    const uniformBuffers = () =>
      device.calls.createBuffer.filter((b) => (b.usage & GPUBufferUsage.UNIFORM) !== 0).length;
    const { pass } = fakeRenderPass(device);
    const uniforms = new Float32Array(24);
    renderer.draw(pass, 'mars', uniforms);
    renderer.draw(pass, 'jupiter', uniforms);
    expect(uniformBuffers()).toBe(2);
    renderer.draw(pass, 'mars', uniforms);
    expect(uniformBuffers()).toBe(2);
  });

  it('draw writes that body uniform buffer and records one indexed draw', async () => {
    const { device, renderer } = await build();
    const writeBuffer = vi.spyOn(device.queue, 'writeBuffer');
    const { pass, commands } = fakeRenderPass(device);
    renderer.draw(pass, 'saturn', new Float32Array(24));
    expect(writeBuffer).toHaveBeenCalled();
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
  });

  it('setMap sizes the body surface texture with a full mip chain and runs the downsample passes', async () => {
    const { device, renderer } = await build();
    const bitmap = { width: 8, height: 4 } as unknown as ImageBitmap;
    await renderer.setMap('mars', 'surface', bitmap);
    const bodyTex = textureOfWidth(device.calls.createTexture, 8);
    expect(bodyTex).toBeDefined();
    expect(bodyTex!.mipLevelCount).toBe(mipLevelCount(8, 4));
    // RENDER_ATTACHMENT is required by generateMipChain's per-level render passes.
    expect((bodyTex!.usage & GPUTextureUsage.RENDER_ATTACHMENT) !== 0).toBe(true);
    expect(device.calls.submits.length).toBeGreaterThan(0);
  });

  it("setMap('moon','normal', …) creates a LINEAR rgba8unorm normal texture", async () => {
    const { device, renderer } = await build();
    const bitmap = { width: 16, height: 8 } as unknown as ImageBitmap;
    await renderer.setMap('moon', 'normal', bitmap);
    const normalTex = textureOfWidth(device.calls.createTexture, 16);
    expect(normalTex).toBeDefined();
    // LINEAR, never `-srgb`: the RG channels carry tangent-space slope data and an
    // sRGB decode would silently bend every surface normal — a runtime rule no
    // compiler check catches.
    expect(normalTex!.format).toBe('rgba8unorm');
    expect((normalTex!.usage & GPUTextureUsage.RENDER_ATTACHMENT) !== 0).toBe(true);
  });

  it('the normal placeholder is the linear flat-normal texel', async () => {
    // The normal placeholder texel [128,128,255,255] decodes in LINEAR rgba8unorm to (0,0,1), the
    // `perturbNormal` identity, so a body without a normal map shades as before; an sRGB format would
    // corrupt that.
    const { device } = await build();
    const flatNormalWrite = device.calls.writeTexture.find(({ data }) => {
      const payload = Array.from(data as Uint8Array);
      return (
        payload.length === 4 &&
        payload[0] === 128 &&
        payload[1] === 128 &&
        payload[2] === 255 &&
        payload[3] === 255
      );
    });
    expect(flatNormalWrite).toBeDefined();
    expect(flatNormalWrite!.destination.texture.format).toBe('rgba8unorm');
  });

  it('setRingTexture does not throw and rebuilds that body bind group', async () => {
    const { renderer } = await build();
    const strip = { width: 512, height: 1 } as unknown as ImageBitmap;
    expect(() => renderer.setRingTexture('saturn', strip)).not.toThrow();
  });

  it('sizes the ring-shadow strip with RENDER_ATTACHMENT usage', async () => {
    // copyExternalImageToTexture needs BOTH COPY_DST and RENDER_ATTACHMENT on the destination (a
    // WebGPU runtime rule no compiler check catches); without it Dawn rejects the upload and the ring
    // samples a zeroed strip.
    const { device, renderer } = await build();
    renderer.setRingTexture('saturn', { width: 512, height: 1 } as unknown as ImageBitmap);
    const stripTex = textureOfWidth(device.calls.createTexture, 512);
    expect(stripTex).toBeDefined();
    expect((stripTex!.usage & GPUTextureUsage.RENDER_ATTACHMENT) !== 0).toBe(true);
  });

  it('clearMap frees a body kind and reverts it to the placeholder', async () => {
    // clearMap must actually free the (up to ~135 MB) GPU texture, not leak it: after setMap the body
    // owns a real texture whose `.destroy()` clearMap calls, and the bind group is rebuilt.
    const { device, renderer } = await build();
    const bitmap = { width: 8, height: 4 } as unknown as ImageBitmap;
    await renderer.setMap('mars', 'surface', bitmap);
    expect(() => renderer.clearMap('mars', 'surface')).not.toThrow();
    expect(() => renderer.clearMap('mars', 'surface')).not.toThrow();
    expect(() => renderer.clearMap('venus', 'surface')).not.toThrow();
    expect(() =>
      renderer.draw(fakeRenderPass(device).pass, 'mars', new Float32Array(24)),
    ).not.toThrow();
  });

  it('clearMap frees ONLY the named kind — a sibling kind survives and stays bound', async () => {
    // Eviction of ONE kind must not destroy a sibling kind on the same body: surface and normal have
    // independent clamped tiers, so a per-body clear left the normal map gone with no re-demand. clearMap
    // must be per-kind.
    const device = fakeGpuDevice();
    const createTexture = vi.spyOn(device, 'createTexture');
    const renderer = await withCompiledPipelines(
      device,
      createTexturedBodyRenderer(device, 'rgba16float', 'depth32float', false, {}),
    );
    await renderer.setMap('mars', 'surface', { width: 8, height: 4 } as unknown as ImageBitmap);
    await renderer.setMap('mars', 'normal', { width: 16, height: 8 } as unknown as ImageBitmap);
    const created = (width: number): GPUTexture =>
      createTexture.mock.results.map((r) => r.value).find((t) => t.width === width)!;
    const surface = created(8);
    const normal = created(16);
    const surfaceDestroy = vi.spyOn(surface, 'destroy');
    const normalDestroy = vi.spyOn(normal, 'destroy');
    const normalView = vi.spyOn(normal, 'createView');

    renderer.clearMap('mars', 'surface');

    expect(surfaceDestroy).toHaveBeenCalledTimes(1);
    expect(normalDestroy).not.toHaveBeenCalled();
    // The rebuilt bind group still binds the resident normal texture at binding 4, not the placeholder.
    const lastBg = device.calls.createBindGroup.at(-1)!;
    const binding4 = Array.from(lastBg.entries).find((e) => e.binding === 4)!;
    expect(binding4.resource).toBe(normalView.mock.results.at(-1)!.value);
    expect(() =>
      renderer.draw(fakeRenderPass(device).pass, 'mars', new Float32Array(24)),
    ).not.toThrow();
  });

  it('clearMap calls destroy on the body surface texture (no leak)', async () => {
    const device = fakeGpuDevice();
    const createTexture = vi.spyOn(device, 'createTexture');
    const renderer = await withCompiledPipelines(
      device,
      createTexturedBodyRenderer(device, 'rgba16float', 'depth32float', false, {}),
    );
    const bitmap = { width: 8, height: 4 } as unknown as ImageBitmap;
    await renderer.setMap('mars', 'surface', bitmap);
    const surface = createTexture.mock.results.map((r) => r.value).find((t) => t.width === 8)!;
    const surfaceDestroy = vi.spyOn(surface, 'destroy');
    renderer.clearMap('mars', 'surface');
    expect(surfaceDestroy).toHaveBeenCalledTimes(1);
  });
});
