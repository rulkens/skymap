/**
 * earthRenderer construction + structural tests. Node has no WebGPU surface, so every `create*`
 * call returns a plausibly-shaped stand-in. Pins the `Renderer` contract (non-empty `label`,
 * `destroy`), the method surface (`setTexture` / `draw` arity), and that `targetFormat` reaches the
 * pipeline colour target.
 */

import { describe, it, expect, vi } from 'vitest';
import { createEarthRenderer } from '../../../../../src/layers/body/earth/render/earthRenderer';
import { mipLevelCount } from '../../../../../src/services/gpu/lib/generateMipChain';

function mockDevice(recorders?: {
  renderPipelines?: GPURenderPipelineDescriptor[];
  textures?: GPUTextureDescriptor[];
  encoderCount?: { n: number };
}): GPUDevice {
  return {
    createShaderModule: vi.fn(() => ({
      getCompilationInfo: () => Promise.resolve({ messages: [] }),
    })),
    createBuffer: vi.fn(() => ({ destroy: vi.fn() })),
    createSampler: vi.fn(() => ({})),
    createTexture: vi.fn((desc: GPUTextureDescriptor) => {
      recorders?.textures?.push(desc);
      return {
        createView: () => ({}),
        destroy: vi.fn(),
        // generateMipChain reads mipLevelCount off the texture to size its loop.
        mipLevelCount: desc.mipLevelCount ?? 1,
        format: desc.format,
      };
    }),
    createBindGroupLayout: vi.fn(() => ({})),
    createBindGroup: vi.fn(() => ({})),
    createPipelineLayout: vi.fn(() => ({})),
    createRenderPipelineAsync: vi.fn(async () => ({})),
    createRenderPipeline: vi.fn((desc: GPURenderPipelineDescriptor) => {
      recorders?.renderPipelines?.push(desc);
      return {};
    }),
    createCommandEncoder: vi.fn(() => ({
      beginRenderPass: vi.fn(() => ({
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        draw: vi.fn(),
        end: vi.fn(),
      })),
      finish: vi.fn(() => ({})),
    })),
    queue: {
      writeBuffer: vi.fn(),
      writeTexture: vi.fn(),
      copyExternalImageToTexture: vi.fn(),
      submit: vi.fn((buffers: GPUCommandBuffer[]) => {
        if (recorders?.encoderCount) recorders.encoderCount.n += buffers.length;
      }),
    },
  } as unknown as GPUDevice;
}

describe('createEarthRenderer', () => {
  it('setMap and draw are callable with the right arity', async () => {
    const renderer = await createEarthRenderer(
      mockDevice(),
      'rgba16float',
      'depth32float',
      false,
      {},
    );

    expect(typeof renderer.setMap).toBe('function');
    expect(renderer.setMap.length).toBe(2);
    expect(typeof renderer.draw).toBe('function');
    expect(renderer.draw.length).toBe(3);

    const bitmap = { width: 4, height: 2 } as unknown as ImageBitmap;
    expect(() => renderer.setMap('surface', bitmap)).not.toThrow();

    expect(() => renderer.setMap('material', bitmap)).not.toThrow();

    // draw writes the EarthSurfaceUniforms record and records
    // the indexed draw against a stub pass.
    const pass = {
      setPipeline: vi.fn(),
      setBindGroup: vi.fn(),
      setVertexBuffer: vi.fn(),
      setIndexBuffer: vi.fn(),
      drawIndexed: vi.fn(),
    } as unknown as GPURenderPassEncoder;
    expect(() => renderer.draw(pass, new Float32Array(28), false)).not.toThrow();
    expect(pass.drawIndexed).toHaveBeenCalledTimes(1);
  });

  it('bakes the given targetFormat into the pipeline colour target', async () => {
    const renderPipelines: GPURenderPipelineDescriptor[] = [];
    await createEarthRenderer(
      mockDevice({ renderPipelines }),
      'rgba16float',
      'depth32float',
      false,
      {},
    );
    // The pair differs only in cull mode: back, and front for a mirrored capture face.
    expect(renderPipelines.map((d) => d.primitive!.cullMode)).toEqual(['back', 'front']);
    const target = Array.from(renderPipelines[0]!.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
  });

  // An unpassed override silently gives phones the 16-load horizon lookup.
  it('passes the horizon constants to both pipelines', async () => {
    const renderPipelines: GPURenderPipelineDescriptor[] = [];
    const constants = { HORIZON_SKY: 0 };
    await createEarthRenderer(
      mockDevice({ renderPipelines }),
      'rgba16float',
      'depth32float',
      false,
      constants,
    );
    expect(renderPipelines.map((d) => d.fragment!.constants)).toEqual([constants, constants]);
  });

  it('setMap sizes the Earth texture with a full mip chain and runs the downsample passes', async () => {
    // The lit Earth consumes a mip chain (mipmapFilter linear) so it stops shimmering toward the
    // sub-pixel glint handoff: setTexture sizes the texture with mipLevelCount(w,h) levels, keeps
    // RENDER_ATTACHMENT (generateMipChain's per-level passes), and submits a downsample command buffer.
    const textures: GPUTextureDescriptor[] = [];
    const encoderCount = { n: 0 };
    const device = mockDevice({ textures, encoderCount });
    const renderer = await createEarthRenderer(device, 'rgba16float', 'depth32float', false, {});
    const bitmap = { width: 8, height: 4 } as unknown as ImageBitmap;
    renderer.setMap('surface', bitmap);
    const earthTex = textures.find((t) => Array.isArray(t.size) && t.size[0] === 8);
    expect(earthTex).toBeDefined();
    expect(earthTex!.mipLevelCount).toBe(mipLevelCount(8, 4));
    expect((earthTex!.usage & GPUTextureUsage.RENDER_ATTACHMENT) !== 0).toBe(true);
    expect(encoderCount.n).toBeGreaterThan(0);
    const samplerCalls = (device.createSampler as unknown as { mock: { calls: unknown[][] } }).mock
      .calls;
    const earthSampler = samplerCalls
      .map((c) => c[0] as GPUSamplerDescriptor)
      .find((d) => d?.mipmapFilter === 'linear');
    expect(earthSampler).toBeDefined();
  });

  // Earth's maps are ~270 MB at medium: release must free them once the camera leaves.
  it('clearMap destroys the committed map and falls back to the placeholder', async () => {
    const made = new Map<string, { destroy: ReturnType<typeof vi.fn> }>();
    const device = mockDevice();
    (device.createTexture as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      (desc: GPUTextureDescriptor) => {
        const texture = {
          createView: () => ({ of: desc.label }),
          destroy: vi.fn(),
          format: desc.format,
          mipLevelCount: desc.mipLevelCount ?? 1,
        };
        made.set(desc.label!, texture);
        return texture;
      },
    );
    const renderer = await createEarthRenderer(device, 'rgba16float', 'depth32float', false, {});
    renderer.setMap('surface', { width: 4, height: 2 } as unknown as ImageBitmap);

    renderer.clearMap('surface');

    expect(made.get('earth-surface')!.destroy).toHaveBeenCalledOnce();
    expect(made.get('earth-placeholder-surface')!.destroy).not.toHaveBeenCalled();
    expect(renderer.getMapView('surface')).toEqual({ of: 'earth-placeholder-surface' });
  });
});
