import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createSelectionRingRenderer } from '../../../../../src/services/gpu/renderers/selectionRing/selectionRingRenderer';

// The fake device records writes and pass commands, so the populated `draw` path
// (pipeline + buffers non-null) runs without a real WebGPU backend.
async function newFakeDeviceRenderer(
  targetFormat?: GPUTextureFormat,
  init?: { occludeAgainstScene?: boolean },
) {
  const device = fakeGpuDevice();
  const ctx = {
    device,
    context: null as unknown as GPUCanvasContext,
    format: 'bgra8unorm' as GPUTextureFormat,
    canvas: null as unknown as HTMLCanvasElement,
    hdrCapable: false,
  };
  const renderer = createSelectionRingRenderer(ctx, targetFormat ?? ctx.format, init);
  await compiled(device, ...renderer.pipelineSpecs());
  const newPass = () => {
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    return { pass, record: device.calls.passes.at(-1)! };
  };
  return { renderer, device, newPass, renderPipelines: device.calls.createRenderPipelineAsync };
}

describe('SelectionRingRenderer occlusion variant', () => {
  it('blends the occlusion pipeline PREMULTIPLIED — the contract sceneTransmittance depends on', async () => {
    // `fragmentOcclude.wesl` returns `shadeRing(...) * sceneTransmittance(...)`:
    // one scalar scaling an already-premultiplied rgba. That is only a fade
    // under a `one` source factor. Flip this target to straight-alpha OVER
    // (`src-alpha`) and the hardware multiplies by alpha a SECOND time — the
    // ring crushes toward black instead of fading out, on a device only. The
    // shader can't state the requirement; this can.
    const { renderPipelines } = await newFakeDeviceRenderer(undefined, {
      occludeAgainstScene: true,
    });
    const occlude = renderPipelines.find((p) => p.label?.includes('occlude'));
    const target = Array.from(occlude!.fragment!.targets!)[0]!;
    expect(target!.blend?.color.srcFactor).toBe('one');
    expect(target!.blend?.color.dstFactor).toBe('one-minus-src-alpha');
  });
});

describe('SelectionRingRenderer.draw', () => {
  it('is a no-op when selection is null', async () => {
    const { renderer, newPass } = await newFakeDeviceRenderer();
    const { pass, record } = newPass();
    renderer.draw(pass, new Float32Array(16), [1280, 720], 1000, null);
    expect(record.commands).toEqual([]);
  });

  it('writes the selection uniform and issues the 6-vertex draw', async () => {
    const { renderer, device, newPass } = await newFakeDeviceRenderer();
    const { pass, record } = newPass();
    renderer.draw(pass, new Float32Array(16), [1280, 720], 1000, {
      worldPos: [1, 2, 3],
      ringRadiusPx: 40,
      alpha: 0.25,
    });

    // The selection buffer write carries ringRadiusPx at float offset 3 and the
    // layer's stroke opacity at 4 — the layout vertex.wesl forwards from.
    const selWrite = device.calls.writeBuffer.find(
      (w) => w.buffer.label === 'selection-ring-selection',
    );
    expect(selWrite).toBeDefined();
    const selData = selWrite!.data as Float32Array;
    expect(selData[0]).toBe(1);
    expect(selData[1]).toBe(2);
    expect(selData[2]).toBe(3);
    expect(selData[3]).toBe(40);
    expect(selData[4]).toBe(0.25);

    expect(record.commands.filter((c) => c.method === 'setPipeline')).toHaveLength(1);
    expect(record.commands.filter((c) => c.method === 'draw').map((c) => c.args)).toEqual([
      [6, 1, 0, 0],
    ]);
  });
});
