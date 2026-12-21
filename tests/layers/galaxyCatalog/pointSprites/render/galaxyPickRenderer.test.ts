import { describe, expect, it } from 'vitest';
import { createGalaxyPickRenderer } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPickRenderer';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../../src/services/gpu/bindGroupLayouts/sourceUniforms';
import { UNIFORM_BYTES } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPointVertexLayout';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { focusBindGroupOf } from '../../../../helpers/gpu/focusBindGroupOf';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

async function setup() {
  const device = fakeGpuDevice();
  const renderer = await createGalaxyPickRenderer(device, focusBindGroupOf(device), false);
  await compiled(device, ...renderer.pipelineSpecs);
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const buffer = (label: string) =>
    device.createBuffer({ label, size: 64, usage: GPUBufferUsage.VERTEX });
  return { device, renderer, pass, buffer };
}

describe('createGalaxyPickRenderer', () => {
  it('drawPoints uploads the caller bytes VERBATIM to its OWN buffer — no post-upload patching', async () => {
    // drawPoints is the point-pick draw surface: it uploads the caller's
    // already-pick-shaped uniform bytes to the renderer's OWN pickUniformBuffer
    // and does nothing else to it. The pick byte-shaping (sentinel, padded
    // size, pickPass=1) lives in `pickUniformBytesOf`, so there are NO
    // post-upload overrides here. Two decoupling invariants asserted together:
    //   1. a single writeBuffer at offset 0 (verbatim upload, no patch writes);
    //   2. it targets the OWN buffer — the visual pass's buffer is never touched.
    const { device, renderer, pass, buffer } = await setup();
    device.calls.writeBuffer.length = 0; // clear construction calls
    const uniformBytes = new ArrayBuffer(UNIFORM_BYTES);
    renderer.drawPoints(
      pass,
      [{ source: 'sdss', vertexBuffer: buffer('vb'), count: 10, sourceBuffer: buffer('src') }],
      uniformBytes,
    );

    // Exactly one writeBuffer: the verbatim upload at offset 0 to the OWN
    // buffer, carrying the caller's bytes unchanged.
    expect(device.calls.writeBuffer).toHaveLength(1);
    expect(device.calls.writeBuffer[0]!.offset).toBe(0);
    expect(device.calls.writeBuffer[0]!.buffer.label).toBe('pick-uniform-buffer');
    expect(device.calls.writeBuffer[0]!.data).toBe(uniformBytes);
  });

  it('builds @group(2) source bind groups against the SOURCE_UNIFORMS_LAYOUT layout (regression: cross-pipeline auto-layout incompatibility)', async () => {
    // GalaxyPointRenderer and GalaxyPickRenderer use an explicit pipeline layout with
    // shared canonical layouts for @group(1) (FadeUniforms) and @group(2)
    // (SourceUniforms), so bind groups built against them are valid for either
    // pipeline. The fake's `setBindGroup` throws on an incompatible layout.
    const { device, renderer, pass, buffer } = await setup();
    const sources = [buffer('A'), buffer('B')];
    device.calls.createBindGroup.length = 0;

    renderer.drawPoints(
      pass,
      [
        { source: 'sdss', vertexBuffer: buffer('vbA'), count: 10, sourceBuffer: sources[0]! },
        { source: '2mrs', vertexBuffer: buffer('vbB'), count: 20, sourceBuffer: sources[1]! },
      ],
      new ArrayBuffer(UNIFORM_BYTES),
    );

    const canonicalSourceLayout = bindGroupLayout(device, SOURCE_UNIFORMS_LAYOUT);
    const sourceGroupCalls = device.calls.createBindGroup.filter(
      (c) => c.layout === canonicalSourceLayout,
    );
    expect(sourceGroupCalls).toHaveLength(2);
    expect(sourceGroupCalls.map((c) => (c.entries as GPUBindGroupEntry[])[0]!.resource)).toEqual(
      sources.map((b) => ({ buffer: b })),
    );
  });
});
