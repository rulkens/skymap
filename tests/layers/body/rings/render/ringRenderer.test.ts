/**
 * ringRenderer construction + structural tests + the RingUniforms byte-layout keep-rule. Pins the `Renderer` contract, the method surface (`setTexture` / `draw`
 * arity), the ring pipeline profile (OVER blend, `cullMode: 'none'`, depth-tested but
 * `depthWriteEnabled: false`) and the `packRingUniforms` byte offsets, whose silent drift is the
 * invisible-until-iOS-drops-the-frame class.
 */

import { describe, it, expect, vi } from 'vitest';
import { withCompiledPipelines } from '../../../../helpers/gpu/withCompiledPipelines';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createRingRenderer } from '../../../../../src/layers/body/rings/render/ringRenderer';
import {
  packRingUniforms,
  RING_UNIFORM_FLOATS,
} from '../../../../../src/layers/body/rings/render/packRingUniforms';

describe('createRingRenderer', () => {
  it('setTexture / draw are callable with the right arity', async () => {
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createRingRenderer(device, 'rgba16float', 'depth32float', false),
    );
    expect(typeof renderer.setTexture).toBe('function');
    expect(renderer.setTexture.length).toBe(1);
    expect(typeof renderer.draw).toBe('function');
    expect(renderer.draw.length).toBe(2);

    const strip = { width: 512, height: 1 } as unknown as ImageBitmap;
    expect(() => renderer.setTexture(strip)).not.toThrow();

    const { pass, commands } = fakeRenderPass(device);
    expect(() => renderer.draw(pass, new Float32Array(RING_UNIFORM_FLOATS))).not.toThrow();
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
  });

  it('sizes the ring strip with RENDER_ATTACHMENT usage', async () => {
    // copyExternalImageToTexture needs BOTH COPY_DST and RENDER_ATTACHMENT on the destination (a
    // WebGPU runtime rule no compiler check catches); without it Dawn rejects the upload and the ring
    // samples a zeroed strip.
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createRingRenderer(device, 'rgba16float', 'depth32float', false),
    );
    renderer.setTexture({ width: 512, height: 1 } as unknown as ImageBitmap);
    const stripTex = device.calls.createTexture.find(
      (t) => Array.isArray(t.size) && t.size[0] === 512,
    );
    expect(stripTex).toBeDefined();
    expect((stripTex!.usage & GPUTextureUsage.RENDER_ATTACHMENT) !== 0).toBe(true);
  });

  it('bakes the foreground profile: over blend, two-sided, depth read / no write', async () => {
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createRingRenderer(device, 'rgba16float', 'depth32float', false),
    );
    expect(device.calls.createRenderPipelineAsync).toHaveLength(1);
    const pipeline = device.calls.createRenderPipelineAsync[0]!;
    const target = Array.from(pipeline.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    // Premultiplied OVER — the fragment premultiplies its reflected colour by
    // coverage itself (so it can lift that term to full albedo where it occults
    // the planet), hence 'one', not 'src-alpha'.
    expect(target!.blend!.color.srcFactor).toBe('one');
    expect(target!.blend!.color.dstFactor).toBe('one-minus-src-alpha');
    expect(pipeline.primitive!.cullMode).toBe('none');
    expect(pipeline.depthStencil!.format).toBe('depth32float');
    expect(pipeline.depthStencil!.depthCompare).toBe('less');
    expect(pipeline.depthStencil!.depthWriteEnabled).toBe(false);
  });

  it('declares a three-binding layout: uniform, sampler, ring strip', async () => {
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createRingRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const entries = Array.from(device.calls.createBindGroupLayout[0]!.entries);
    const byBinding = new Map(entries.map((e) => [e.binding, e]));
    expect(byBinding.get(0)!.buffer!.type).toBe('uniform');
    expect(byBinding.get(1)!.sampler).toBeDefined();
    expect(byBinding.get(2)!.texture).toBeDefined();
  });
});

describe('packRingUniforms byte layout (RingUniforms keep-rule)', () => {
  it('places sunDirLocal@64, planetRadiusRatio@76, camPosLocal@80, innerRatio@92, size 96', () => {
    const mvp = Float32Array.from({ length: 16 }, (_, i) => i + 1);
    const sun: [number, number, number] = [0.1, 0.2, 0.3];
    const cam: [number, number, number] = [1.5, -2.5, 3.5];
    const u = packRingUniforms(mvp, sun, 0.43, cam, 0.53);

    expect(u).toHaveLength(24);
    expect(u.byteLength).toBe(96);
    for (let i = 0; i < 16; i++) expect(u[i]).toBe(mvp[i]);
    expect(u[16]).toBeCloseTo(0.1);
    expect(u[17]).toBeCloseTo(0.2);
    expect(u[18]).toBeCloseTo(0.3);
    // planetRadiusRatio at float 19 (byte 76) — fills sunDirLocal's vec3 tail.
    expect(u[19]).toBeCloseTo(0.43);
    // camPosLocal at floats 20..22 (byte 80) — a 16-byte-aligned vec3.
    expect(u[20]).toBeCloseTo(1.5);
    expect(u[21]).toBeCloseTo(-2.5);
    expect(u[22]).toBeCloseTo(3.5);
    // innerRatio at float 23 (byte 92) — fills camPosLocal's vec3 tail.
    expect(u[23]).toBeCloseTo(0.53);
  });
});
