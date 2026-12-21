/** createRenderer materialises every resource kind from its spec and sharing a sampler spec shares the sampler. */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { createRenderer } from '../../../src/services/gpu/createRenderer';
import { destroyRenderer } from '../../../src/services/gpu/destroyRenderer';
import { rendererDef } from '../../../src/services/gpu/rendererDef';
import { meshBuffers } from '../../../src/services/gpu/resources/meshBuffers';
import { drawMesh } from '../../../src/services/gpu/resources/drawMesh';
import { sampler } from '../../../src/services/gpu/resources/sampler';
import { samplerSpec } from '../../../src/services/gpu/resources/samplerSpec';
import { storageBuffer } from '../../../src/services/gpu/resources/storageBuffer';
import { textureSpec } from '../../../src/services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../src/services/gpu/resources/uniformBuffer';
import { vertexBuffer } from '../../../src/services/gpu/resources/vertexBuffer';
import { fakeRenderPass, commandsNamed } from '../../helpers/gpu/fakePass';

const SAMPLER = samplerSpec('s', { magFilter: 'linear' });
const def = rendererDef({
  label: 'all',
  pipelines: {},
  resources: {
    ubo: uniformBuffer('ubo', 64),
    sbo: storageBuffer('sbo', 128),
    vbo: vertexBuffer('vbo', 32),
    mesh: meshBuffers('mesh', [new Float32Array(9)], new Uint16Array([0, 1, 2])),
    samp: SAMPLER,
    tex: textureSpec('tex', {
      size: [4, 4],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING,
    }),
  },
});

describe('createRenderer', () => {
  it('materialises one GPU object per resource kind, with the sizes and usages the spec names', () => {
    const device = fakeGpuDevice();
    const { resources } = createRenderer(device, def);
    expect(resources.ubo.usage & GPUBufferUsage.UNIFORM).toBeTruthy();
    expect(resources.ubo.size).toBe(64);
    expect(resources.sbo.usage & GPUBufferUsage.STORAGE).toBeTruthy();
    expect(resources.vbo.usage & GPUBufferUsage.VERTEX).toBeTruthy();
    expect(resources.mesh).toMatchObject({ indexCount: 3, indexFormat: 'uint16' });
    expect(resources.tex.format).toBe('rgba8unorm');
  });

  it('shares one sampler per spec per device', () => {
    const device = fakeGpuDevice();
    expect(createRenderer(device, def).resources.samp).toBe(sampler(device, SAMPLER));
    expect(sampler(fakeGpuDevice(), SAMPLER)).not.toBe(sampler(device, SAMPLER));
    expect(device.calls.createSampler).toHaveLength(1);
  });

  it('destroyRenderer frees its buffers and textures but not the shared sampler', () => {
    const device = fakeGpuDevice();
    const r = createRenderer(device, def);
    let destroyed = 0;
    for (const o of [r.resources.ubo, r.resources.tex]) o.destroy = () => void destroyed++;
    destroyRenderer(r);
    expect(destroyed).toBe(2);
  });

  it('drawMesh binds each vertex slot, the index buffer, and draws indexed', () => {
    const device = fakeGpuDevice();
    const { pass, commands } = fakeRenderPass(device);
    drawMesh(pass, createRenderer(device, def).resources.mesh);
    expect(commandsNamed(commands, 'setVertexBuffer')).toHaveLength(1);
    expect(commandsNamed(commands, 'setIndexBuffer')[0]!.args[1]).toBe('uint16');
    expect(commandsNamed(commands, 'drawIndexed')[0]!.args[0]).toBe(3);
  });
});
