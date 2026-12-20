/**
 * prefilterCubeGgx — structural tests against a mocked GPUDevice (Vitest has
 * no WebGPU surface; `generateMipChain.test.ts`'s pattern). The lobe quality
 * is the visual gate; what is pinned here is the wiring a bare call count
 * misses: each pass writes its own (mip, face) subresource while the source
 * view stays pinned to mip 0, and the dynamic offset a pass binds selects the
 * parameter block that names that pass's face and roughness.
 */

import { describe, it, expect } from 'vitest';
import { prefilterCubeGgx } from '../../../../src/services/gpu/lib/prefilterCubeGgx';
import { prefilterCubeGgxPipeline } from '../../../../src/services/gpu/lib/prefilterCubeGgxPipelines';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { descriptorOf, fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';

async function run(mips: number) {
  const device = fakeGpuDevice();
  const cube = device.createTexture({
    size: [4, 4, 6],
    format: 'rgba16float',
    mipLevelCount: mips,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const pipeline = await renderPipeline(device, prefilterCubeGgxPipeline('rgba16float'));
  prefilterCubeGgx(device, cube, pipeline);
  return device.calls;
}

const viewOf = (resource: GPUBindingResource) => descriptorOf<GPUTextureViewDescriptor>(resource);

describe('prefilterCubeGgx', () => {
  it('opens one pass per (mip ≥ 1, face), rendering into that mip/layer while sampling a cube view pinned to mip 0', async () => {
    const calls = await run(4); // mips 1..3 × 6 faces

    expect(calls.passes).toHaveLength(18);
    expect(calls.submits).toEqual([1]);
    calls.passes.forEach((pass, i) => {
      const desc = pass.descriptor as GPURenderPassDescriptor;
      const view = viewOf(Array.from(desc.colorAttachments)[0]!.view);
      expect(view.baseMipLevel).toBe(1 + Math.floor(i / 6));
      expect(view.mipLevelCount).toBe(1);
      expect(view.baseArrayLayer).toBe(i % 6);
      expect(view.arrayLayerCount).toBe(1);
    });

    expect(calls.createBindGroup).toHaveLength(1);
    const src = viewOf(
      Array.from(calls.createBindGroup[0]!.entries).find((e) => e.binding === 0)!.resource,
    );
    expect(src.dimension).toBe('cube');
    expect(src.baseMipLevel ?? 0).toBe(0);
    expect(src.mipLevelCount).toBe(1);
  });

  it('roughness climbs 0 → 1 across the mips, so the coarsest mip is the roughness-1 level the diffuse term reads', async () => {
    const calls = await run(4);

    expect(calls.writeBuffer).toHaveLength(1);
    const params = new DataView(calls.writeBuffer[0]!.data as ArrayBuffer);
    const dynamicOffsets = calls.passes
      .map((p) => p.commands.find((c) => c.method === 'setBindGroup')!.args[2] as number[])
      .map((o) => o[0]!);
    expect(dynamicOffsets).toHaveLength(18);
    dynamicOffsets.forEach((offset, i) => {
      expect(offset % 256).toBe(0);
      expect(params.getUint32(offset, true)).toBe(i % 6);
      expect(params.getFloat32(offset + 4, true)).toBeCloseTo((1 + Math.floor(i / 6)) / 3, 6);
    });
    expect(params.getFloat32(dynamicOffsets[17]! + 4, true)).toBe(1);
  });
});
