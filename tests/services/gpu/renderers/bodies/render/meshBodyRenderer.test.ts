/**
 * meshBodyRenderer: every GPU object a resident mesh owns is released with it, and the three
 * specs compile against their WGSL (the fake device rejects a layout that drifts from the
 * shader's `@group`/`@binding` decorations, which otherwise only fails in the browser).
 */

import { describe, it, expect, vi } from 'vitest';
import { descriptorOf, fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { createMeshBodyRenderer } from '../../../../../../src/services/gpu/renderers/bodies/render/meshBodyRenderer';
import { setMesh } from '../../../../../../src/services/gpu/renderers/bodies/render/jobs/setMesh';
import { setEnvBrdf } from '../../../../../../src/services/gpu/renderers/bodies/render/jobs/setEnvBrdf';
import { drawMeshBody } from '../../../../../../src/services/gpu/renderers/bodies/render/draw/drawMeshBody';
import { clearEnvBrdf } from '../../../../../../src/services/gpu/renderers/bodies/utils/clearEnvBrdf';
import { ready } from '../../../../../../src/services/gpu/ready';
import { commandsNamed, fakeRenderPass } from '../../../../../helpers/gpu/fakePass';
import type { MeshBodyUniformValues } from '../../../../../../src/services/gpu/renderers/bodies/@types/MeshBodyUniformValues';
import { clearMesh } from '../../../../../../src/services/gpu/renderers/bodies/utils/clearMesh';
import { isMeshResident } from '../../../../../../src/services/gpu/renderers/bodies/utils/isMeshResident';
import { meshProbeOf } from '../../../../../../src/services/gpu/renderers/bodies/utils/meshProbeOf';
import { createMeshShadowLedger } from '../../../../../../src/utils/meshBodies/createMeshShadowLedger';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../../../src/compositions/appCubemapCaptures';
import { mipLevelCount } from '../../../../../../src/services/gpu/lib/generateMipChain';
import type { MeshAsset } from '../../../../../../src/@types/data/mesh/MeshAsset';

/** The fake device, with `destroy` spied on every texture it creates, in creation order. */
function trackedDevice() {
  const device = fakeGpuDevice();
  const textures: GPUTexture[] = [];
  const createTexture = device.createTexture.bind(device);
  device.createTexture = (desc) => {
    const texture = createTexture(desc);
    vi.spyOn(texture, 'destroy');
    textures.push(texture);
    return texture;
  };
  return { device, textures };
}

async function makeRenderer(device: GPUDevice) {
  const renderer = createMeshBodyRenderer(device, {
    targetFormat: 'rgba16float',
    depthFormat: 'depth32float',
    reversedZ: false,
  });
  await compiled(device, ...Object.values(renderer.pipelines));
  return renderer;
}

// The draw's residency gates are under test, not the values it writes.
const UNIFORMS = new Proxy({}, { get: () => new Float32Array(16) }) as MeshBodyUniformValues;

const descOf = (texture: GPUTexture) => descriptorOf<GPUTextureDescriptor>(texture);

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

describe('createMeshBodyRenderer', () => {
  it('compiles the body, contact and shadow pipelines against their shaders', async () => {
    const device = fakeGpuDevice();
    await expect(makeRenderer(device)).resolves.toBeDefined();
  });

  it('setMesh mints a 6-layer rgba16float probe cube with a full mip chain and a depth texture, both destroyed by clearMesh', async () => {
    const { device, textures } = trackedDevice();
    const renderer = await makeRenderer(device);
    await setMesh(renderer, 'a', stubAsset(), createMeshShadowLedger());

    expect(isMeshResident(renderer, 'a')).toBe(true);
    expect(meshProbeOf(renderer, 'a')).not.toBeNull();
    expect(meshProbeOf(renderer, 'missing')).toBeNull();

    const faceSizePx = APP_CUBEMAP_CAPTURE_REGISTRY.probe.faceSizePx;
    const cube = textures.find((t) => descOf(t).format === 'rgba16float')!;
    expect(descOf(cube).size).toEqual([faceSizePx, faceSizePx, 6]);
    expect(descOf(cube).usage & GPUTextureUsage.RENDER_ATTACHMENT).toBeTruthy();
    // Full chain: the coarsest mip is 1 px, the roughness-1 level the diffuse term reads.
    expect(faceSizePx >> (mipLevelCount(faceSizePx, faceSizePx) - 1)).toBe(1);
    expect(descOf(cube).mipLevelCount).toBe(mipLevelCount(faceSizePx, faceSizePx));
    const depth = textures.find((t) => descOf(t).format === 'depth32float')!;
    expect(descOf(depth).size).toEqual([faceSizePx, faceSizePx, 1]);

    clearMesh(renderer, 'a', createMeshShadowLedger());
    expect(cube.destroy).toHaveBeenCalledTimes(1);
    expect(depth.destroy).toHaveBeenCalledTimes(1);
    expect(isMeshResident(renderer, 'a')).toBe(false);
    expect(meshProbeOf(renderer, 'a')).toBeNull();
  });

  it('draws no mesh until the environment BRDF lands, and none after it is cleared', async () => {
    const { device, textures } = trackedDevice();
    const renderer = await makeRenderer(device);
    await setMesh(renderer, 'a', stubAsset(), createMeshShadowLedger());
    const mesh = ready(device, renderer)!;
    const draws = () => {
      const { pass, commands } = fakeRenderPass(device);
      drawMeshBody(pass, mesh, 'a', UNIFORMS, null);
      return commandsNamed(commands, 'drawIndexed').length;
    };
    expect(draws()).toBe(0);

    // Deliberately non-square: a square table would hide a swapped width and height.
    await setEnvBrdf(renderer, {
      width: 8,
      height: 4,
      format: 'rg16float',
      texels: new Uint8Array(8 * 4 * 4),
    });
    const lut = textures.find((t) => descOf(t).format === 'rg16float')!;
    expect(descOf(lut).size).toEqual([8, 4]);
    expect(draws()).toBe(1);

    clearEnvBrdf(renderer);
    expect(lut.destroy).toHaveBeenCalledTimes(1);
    expect(draws()).toBe(0);
  });

  it('uploads a contact shadow as r8unorm and frees it on clear', async () => {
    const { device, textures } = trackedDevice();
    const renderer = await makeRenderer(device);

    await setMesh(renderer, 'a', stubAsset(), createMeshShadowLedger());
    expect(textures.some((t) => descOf(t).format === 'r8unorm')).toBe(false);

    const contactShadow = { width: 4, height: 4 } as unknown as ImageBitmap;
    await setMesh(renderer, 'b', { ...stubAsset(), contactShadow }, createMeshShadowLedger());
    const shadow = textures.find((t) => descOf(t).format === 'r8unorm')!;
    expect(descOf(shadow).size).toEqual([4, 4, 1]);
    // copyExternalImageToTexture rejects a destination without RENDER_ATTACHMENT,
    // leaving the mask all zeros — a black patch under the rover.
    expect(descOf(shadow).usage & GPUTextureUsage.RENDER_ATTACHMENT).not.toBe(0);

    clearMesh(renderer, 'b', createMeshShadowLedger());
    expect(shadow.destroy).toHaveBeenCalledTimes(1);
  });
});
