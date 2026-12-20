/**
 * generateMipChain + mipLevelCount tests.
 *
 * Two layers, matching the brief:
 *
 *   - `mipLevelCount` is pure `floor(log2(max(w,h))) + 1` math — pinned with
 *     hand-computed values, including a non-power-of-two size, because a wrong
 *     count silently under- or over-allocates a texture's mip chain at every
 *     call site.
 *   - `generateMipChain` is exercised structurally against the shared fake device
 *     (Vitest has no WebGPU surface). The
 *     real downsample QUALITY is the VISUAL gate; here we pin that it issues
 *     exactly one render pass per level below 0, draws the fullscreen triangle
 *     each time, and wires each pass to sample the parent level (bind group)
 *     and render into the child level (colour attachment). A stale-view bug —
 *     sampling the same level it writes, or off-by-one on the level index —
 *     would slip past a bare call-count assertion, so we check the baseMipLevel
 *     wiring directly.
 */

import { describe, it, expect } from 'vitest';
import { generateMipChain, mipLevelCount } from '../../../../src/services/gpu/lib/generateMipChain';
import { mipChainPipeline } from '../../../../src/services/gpu/lib/mipChainPipelines';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { descriptorOf, fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';

describe('mipLevelCount', () => {
  it('is floor(log2(max(w,h))) + 1 across power-of-two and non-power-of-two sizes', () => {
    expect(mipLevelCount(1, 1)).toBe(1); // 1x1 — already the smallest level
    expect(mipLevelCount(2, 1)).toBe(2); // 2x1 -> 1x1
    expect(mipLevelCount(256, 256)).toBe(9); // log2(256)=8, +1
    expect(mipLevelCount(8192, 4096)).toBe(14); // driven by max side (8192) -> log2=13, +1
    expect(mipLevelCount(640, 480)).toBe(10); // floor(log2(640))=9, +1
  });
});

async function setup(
  width: number,
  height: number,
  mips: number,
  format: GPUTextureFormat = 'rgba8unorm-srgb',
) {
  const device = fakeGpuDevice();
  const texture = device.createTexture({
    size: [width, height, 1],
    format,
    mipLevelCount: mips,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
  });
  const pipeline = await renderPipeline(device, mipChainPipeline(format));
  generateMipChain(device, texture, pipeline);
  return device;
}

const viewOf = (resource: GPUBindingResource) => descriptorOf<GPUTextureViewDescriptor>(resource);

describe('generateMipChain', () => {
  it('issues one fullscreen render pass per mip level below 0', async () => {
    // 8x8 texture -> 4 mip levels (8,4,2,1) -> 3 downsample passes.
    const { calls } = await setup(8, 8, 4);
    expect(calls.passes).toHaveLength(3);
    for (const pass of calls.passes) {
      const draws = pass.commands.filter((c) => c.method === 'draw');
      expect(draws.map((d) => d.args)).toEqual([[3, 1, 0, 0]]); // covering triangle, one instance
    }
    expect(calls.submits).toEqual([1]); // one command buffer for the whole chain
  });

  it('compiles no pipeline itself; the colour target is the pipeline spec format', () => {
    const spec = mipChainPipeline('rgba8unorm-srgb');
    expect(Array.from(spec.fragment!.targets)[0]!.format).toBe('rgba8unorm-srgb');
  });

  it('samples the parent level and renders into the child level for each pass', async () => {
    const { calls } = await setup(4, 4, 3); // levels 4,2,1 -> passes for level 1 and 2
    for (let i = 0; i < 2; i++) {
      const desc = calls.passes[i]!.descriptor as GPURenderPassDescriptor;
      const attachment = Array.from(desc.colorAttachments)[0]!;
      expect(viewOf(attachment!.view).baseMipLevel).toBe(i + 1);

      const entries = Array.from(calls.createBindGroup[i]!.entries) as GPUBindGroupEntry[];
      expect(viewOf(entries.find((e) => e.binding === 0)!.resource).baseMipLevel).toBe(i);
    }
  });

  it('is a no-op for a single-level texture (nothing to downsample)', async () => {
    const { calls } = await setup(1, 1, 1);
    expect(calls.passes).toHaveLength(0);
    expect(calls.submits).toHaveLength(0);
  });
});
