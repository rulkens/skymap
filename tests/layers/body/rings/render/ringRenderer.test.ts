/**
 * The ring pipeline profile (OVER blend, two-sided, depth-tested but not written) and that
 * drawRing records one indexed draw. Uniform byte offsets come from the shader, not a hand packer.
 */

import { describe, it, expect, vi } from 'vitest';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createRingRenderer } from '../../../../../src/layers/body/rings/render/ringRenderer';
import { drawRing } from '../../../../../src/layers/body/rings/render/draw/drawRing';
import { ready } from '../../../../../src/services/gpu/ready';

vi.mock('../../../../../src/utils/gpu/writeUniforms', () => ({ writeUniforms: vi.fn() }));

const OPTS = {
  targetFormat: 'rgba16float',
  depthFormat: 'depth32float',
  reversedZ: false,
} as const;

describe('createRingRenderer', () => {
  it('bakes the foreground profile: over blend, two-sided, depth read / no write', async () => {
    const device = fakeGpuDevice();
    const ring = createRingRenderer(device, OPTS);
    await compiled(device, ...Object.values(ring.pipelines));
    expect(device.calls.createRenderPipelineAsync).toHaveLength(1);
    const pipeline = device.calls.createRenderPipelineAsync[0]!;
    const target = Array.from(pipeline.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    // The fragment premultiplies its reflected colour by coverage itself, hence 'one'.
    expect(target!.blend!.color.srcFactor).toBe('one');
    expect(target!.blend!.color.dstFactor).toBe('one-minus-src-alpha');
    expect(pipeline.primitive!.cullMode).toBe('none');
    expect(pipeline.depthStencil!.format).toBe('depth32float');
    expect(pipeline.depthStencil!.depthCompare).toBe('less');
    expect(pipeline.depthStencil!.depthWriteEnabled).toBe(false);
  });

  it('keeps a ring map layer with a transparent placeholder', () => {
    const { resources } = createRingRenderer(fakeGpuDevice(), OPTS);
    expect([...resources.maps.placeholders.keys()]).toEqual(['ring']);
  });
});

describe('drawRing', () => {
  it('writes the uniforms and records one indexed draw', async () => {
    const device = fakeGpuDevice();
    const ring = createRingRenderer(device, OPTS);
    await compiled(device, ...Object.values(ring.pipelines));
    const { pass, commands } = fakeRenderPass(device);
    drawRing(pass, ready(device, ring)!, {} as never);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
    expect(device.calls.writeBuffer.some((w) => w.buffer === ring.resources.uniforms)).toBe(true);
  });
});
