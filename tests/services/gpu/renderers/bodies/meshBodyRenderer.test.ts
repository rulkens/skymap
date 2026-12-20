/**
 * meshBodyRenderer bind-group split.
 *
 * Vitest runs in Node without a WebGPU surface, so every `create*` call returns
 * a plausibly-shaped stand-in (the `texturedBodyRenderer.test.ts` pattern).
 * What's pinned here is the group SPLIT — per-body resources at group 0, the
 * renderer-wide sampler + env-BRDF LUT at group 1, the host's horizon atlas and the sun shadow array at 2 — because a layout that
 * drifts from the shader's `@group`/`@binding` decorations only fails at
 * device-validation time in the browser, which no other check here reaches.
 */

import { describe, it, expect, vi } from 'vitest';
import { createMeshBodyRenderer } from '../../../../../src/services/gpu/renderers/bodies/meshBodyRenderer';
import { MESH_TEXTURE_SLOTS } from '../../../../../src/data/mesh/meshTextureSlots';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../../src/compositions/appCubemapCaptures';
import { mipLevelCount } from '../../../../../src/services/gpu/lib/generateMipChain';
import type { MeshAsset } from '../../../../../src/@types/data/mesh/MeshAsset';

const LUT_VIEW = { __envBrdfView: true };

function stubLut(): GPUTexture {
  return { createView: () => LUT_VIEW } as unknown as GPUTexture;
}

type TextureStub = { desc: GPUTextureDescriptor; destroy: ReturnType<typeof vi.fn> };

function mockDevice(recorders?: {
  bindGroupLayouts?: GPUBindGroupLayoutDescriptor[];
  bindGroupDescs?: GPUBindGroupDescriptor[];
  samplers?: GPUSamplerDescriptor[];
  bindGroups?: Map<string, object>;
  textures?: TextureStub[];
}): GPUDevice {
  return {
    createShaderModule: vi.fn(() => ({
      getCompilationInfo: () => Promise.resolve({ messages: [] }),
    })),
    createBuffer: vi.fn(() => ({ destroy: vi.fn() })),
    createSampler: vi.fn((desc: GPUSamplerDescriptor) => {
      recorders?.samplers?.push(desc);
      return {};
    }),
    createTexture: vi.fn((desc: GPUTextureDescriptor) => {
      const texture = {
        desc,
        createView: () => ({}),
        destroy: vi.fn(),
        // generateMipChain reads mipLevelCount off the texture to size its loop.
        mipLevelCount: desc.mipLevelCount ?? 1,
        format: desc.format,
      };
      recorders?.textures?.push(texture);
      return texture;
    }),
    createBindGroupLayout: vi.fn((desc: GPUBindGroupLayoutDescriptor) => {
      // The owner's mip/prefilter layouts are not the renderer's own.
      if (!/^(mipBlit|prefilterCube)/.test(desc.label ?? ''))
        recorders?.bindGroupLayouts?.push(desc);
      return {};
    }),
    createBindGroup: vi.fn((desc: GPUBindGroupDescriptor) => {
      recorders?.bindGroupDescs?.push(desc);
      const group = {};
      if (recorders?.bindGroups && typeof desc.label === 'string') {
        recorders.bindGroups.set(desc.label, group);
      }
      return group;
    }),
    createPipelineLayout: vi.fn(() => ({})),
    createRenderPipelineAsync: vi.fn(async () => ({})),
    createRenderPipeline: vi.fn(() => ({})),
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
      copyExternalImageToTexture: vi.fn(),
      submit: vi.fn(),
    },
  } as unknown as GPUDevice;
}

async function makeRenderer(device: GPUDevice) {
  return await createMeshBodyRenderer({
    device,
    targetFormat: 'rgba16float',
    depthFormat: 'depth32float',
    reversedZ: false,
    envBrdfLut: stubLut(),
  });
}

function stubAsset(): MeshAsset {
  const bitmap = { width: 2, height: 2 } as unknown as ImageBitmap;
  return {
    boundingRadiusM: 1,
    vertexCount: 3,
    indexCount: 3,
    positions: new Float32Array(9),
    normals: new Float32Array(9),
    tangents: new Float32Array(12),
    uvs: new Float32Array(6),
    indices: new Uint32Array([0, 1, 2]),
    albedo: bitmap,
    metalRough: bitmap,
    normalMap: bitmap,
  };
}

function stubAssetWithContactShadow(): MeshAsset {
  return { ...stubAsset(), contactShadow: { width: 4, height: 4 } as unknown as ImageBitmap };
}

function stubPass(): GPURenderPassEncoder & { setBindGroup: ReturnType<typeof vi.fn> } {
  return {
    setPipeline: vi.fn(),
    setBindGroup: vi.fn(),
    setVertexBuffer: vi.fn(),
    setIndexBuffer: vi.fn(),
    drawIndexed: vi.fn(),
  } as unknown as GPURenderPassEncoder & { setBindGroup: ReturnType<typeof vi.fn> };
}

describe('createMeshBodyRenderer', () => {
  it('mints the body, global and contact layouts; the per-body one carries the uniform, MESH_TEXTURE_SLOTS and probe-cube bindings and no sampler', async () => {
    const bindGroupLayouts: GPUBindGroupLayoutDescriptor[] = [];
    await makeRenderer(mockDevice({ bindGroupLayouts }));
    expect(bindGroupLayouts.map((l) => l.label)).toEqual([
      'meshBody-body-bgl',
      'meshBody-global-bgl',
      'meshBody-horizon-bgl',
      'meshBody-contact-bgl',
      'meshBody-shadow-bgl',
    ]);
    // `lib/meshShadow.wesl` reads a texture_depth_2d_array through a sampler_comparison.
    const [, shadowMap, shadowSampler] = Array.from(bindGroupLayouts[2]!.entries);
    expect(shadowMap!.texture).toEqual({ sampleType: 'depth', viewDimension: '2d-array' });
    expect(shadowSampler!.sampler).toEqual({ type: 'comparison' });

    // Binding 5 is the probe cube the fragment declares after the material maps.
    const bodyEntries = Array.from(bindGroupLayouts[0]!.entries);
    expect(bodyEntries.map((e) => e.binding)).toEqual([
      0,
      ...MESH_TEXTURE_SLOTS.map((s) => s.binding),
      5,
    ]);
    expect(bodyEntries[bodyEntries.length - 1]!.texture!.viewDimension).toBe('cube');
    expect(bodyEntries.some((e) => e.sampler !== undefined)).toBe(false);
  });

  it('binds the LUT and its clamp sampler in the global group', async () => {
    const bindGroupLayouts: GPUBindGroupLayoutDescriptor[] = [];
    const bindGroupDescs: GPUBindGroupDescriptor[] = [];
    const samplers: GPUSamplerDescriptor[] = [];
    await makeRenderer(mockDevice({ bindGroupLayouts, bindGroupDescs, samplers }));

    // Layout and bind group must agree with the fragment's @group(1)
    // decorations: sampler, LUT texture, LUT sampler.
    const globalEntries = Array.from(bindGroupLayouts[1]!.entries);
    expect(globalEntries.map((e) => e.binding)).toEqual([0, 1, 2]);
    expect(globalEntries[1]!.texture).toBeDefined();
    expect(globalEntries[2]!.sampler).toBeDefined();

    const globalGroup = bindGroupDescs.find((d) => d.label === 'meshBody-global-bg')!;
    expect(Array.from(globalGroup.entries)[1]!.resource).toBe(LUT_VIEW);

    // Clamp-to-edge, not the material sampler's repeat: the LUT is indexed by
    // (NoV, roughness), so wrapping folds grazing NoV onto the NoV = 1 column.
    const lutSampler = samplers.find((s) => s.label === 'meshBody-lut-sampler')!;
    expect(lutSampler.addressModeU).toBe('clamp-to-edge');
    expect(lutSampler.addressModeV).toBe('clamp-to-edge');
  });

  it('setMesh mints a 6-layer rgba16float probe cube with a full mip chain and a depth texture, both destroyed by clearMesh', async () => {
    const textures: TextureStub[] = [];
    const renderer = await makeRenderer(mockDevice({ textures }));
    renderer.setMesh('a', stubAsset());

    const probe = renderer.probeOf('a')!;
    expect(probe).not.toBeNull();
    expect(renderer.probeOf('missing')).toBeNull();

    const faceSizePx = APP_CUBEMAP_CAPTURE_REGISTRY.probe.faceSizePx;
    const expectedMipLevelCount = mipLevelCount(faceSizePx, faceSizePx);

    const cube = textures.find((t) => t.desc.format === 'rgba16float')!;
    expect(cube.desc.size).toEqual([faceSizePx, faceSizePx, 6]);
    expect(cube.desc.usage & GPUTextureUsage.RENDER_ATTACHMENT).toBeTruthy();
    // Full chain: the coarsest mip is 1 px, the roughness-1 level the diffuse term reads.
    expect(faceSizePx >> (expectedMipLevelCount - 1)).toBe(1);
    expect(cube.desc.mipLevelCount).toBe(expectedMipLevelCount);

    const depth = textures.find((t) => t.desc.format === 'depth32float')!;
    expect(depth.desc.size).toEqual([faceSizePx, faceSizePx, 1]);

    renderer.clearMesh('a');
    expect(cube.destroy).toHaveBeenCalledTimes(1);
    expect(depth.destroy).toHaveBeenCalledTimes(1);
    expect(renderer.probeOf('a')).toBeNull();
  });

  it('uploads a contact shadow as r8unorm and frees it on clear', async () => {
    const textures: TextureStub[] = [];
    const renderer = await makeRenderer(mockDevice({ textures }));

    renderer.setMesh('a', stubAsset());
    expect(textures.some((t) => t.desc.format === 'r8unorm')).toBe(false);

    renderer.setMesh('b', stubAssetWithContactShadow());
    const shadow = textures.find((t) => t.desc.format === 'r8unorm')!;
    expect(shadow.desc.size).toEqual([4, 4, 1]);
    // copyExternalImageToTexture rejects a destination without RENDER_ATTACHMENT,
    // leaving the mask all zeros — a black patch under the rover.
    expect(shadow.desc.usage & GPUTextureUsage.RENDER_ATTACHMENT).not.toBe(0);

    renderer.clearMesh('b');
    expect(shadow.destroy).toHaveBeenCalledTimes(1);
  });

  it("draw binds the body's own group at 0, the shared group at 1 and the horizon atlas at 2", async () => {
    const bindGroups = new Map<string, object>();
    const renderer = await makeRenderer(mockDevice({ bindGroups }));
    renderer.setMesh('a', stubAsset());
    renderer.setMesh('b', stubAsset());

    const pass = stubPass();
    const atlas = {} as GPUTextureView;
    renderer.draw(pass, 'a', new Float32Array(32), atlas);
    renderer.draw(pass, 'b', new Float32Array(32), atlas);
    renderer.draw(pass, 'a', new Float32Array(32), null);

    const bound = pass.setBindGroup.mock.calls as [number, object][];
    const atIndex = (i: number) => bound.filter((c) => c[0] === i).map((c) => c[1]);
    expect(atIndex(0)).toEqual([
      bindGroups.get('meshBody-bg-a'),
      bindGroups.get('meshBody-bg-b'),
      bindGroups.get('meshBody-bg-a'),
    ]);
    // One global group for the whole renderer: every draw binds the SAME object.
    const globals = atIndex(1);
    expect(new Set(globals).size).toBe(1);
    expect(globals[0]).not.toBe(bindGroups.get('meshBody-bg-a'));
    // One horizon group per atlas view, and the stand-in for a body off the ground.
    const [first, second, offGround] = atIndex(2);
    expect(first).toBe(bindGroups.get('meshBody-horizon-bg'));
    expect(second).toBe(first);
    expect(offGround).toBe(bindGroups.get('meshBody-horizon-stand-in-bg'));
    expect(offGround).not.toBe(first);
  });
});
