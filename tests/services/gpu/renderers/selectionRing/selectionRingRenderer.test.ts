import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createSelectionRingRenderer } from '../../../../../src/services/gpu/renderers/selectionRing/render/selectionRingRenderer';
import { drawSelectionRing } from '../../../../../src/services/gpu/renderers/selectionRing/render/draw/drawSelectionRing';
import { ready } from '../../../../../src/services/gpu/ready';

async function newRing() {
  const device = fakeGpuDevice();
  const renderer = createSelectionRingRenderer(device, 'bgra8unorm');
  await compiled(device, ...Object.values(renderer.pipelines));
  return { renderer, device, view: ready(device, renderer)! };
}

describe('selectionRingRenderer', () => {
  it('blends the occlusion pipeline PREMULTIPLIED, the contract sceneTransmittance depends on', async () => {
    // `fragmentOcclude.wesl` returns one scalar scaling an already-premultiplied rgba: a fade
    // only under a `one` source factor. Straight-alpha OVER would multiply alpha twice and crush
    // the ring toward black on a device, which the shader cannot state.
    const { device } = await newRing();
    const occlude = device.calls.createRenderPipelineAsync.find((p) =>
      p.label?.includes('occlude'),
    );
    const target = Array.from(occlude!.fragment!.targets!)[0]!;
    expect(target!.blend?.color.srcFactor).toBe('one');
    expect(target!.blend?.color.dstFactor).toBe('one-minus-src-alpha');
  });
});

describe('drawSelectionRing', () => {
  it('writes the selection uniform and issues the 6-vertex draw on the plain pipeline', async () => {
    const { device, view } = await newRing();
    const { pass, commands } = fakeRenderPass(device);
    drawSelectionRing(pass, view, new Float32Array(16), [1280, 720], 1000, {
      worldPos: [1, 2, 3],
      ringRadiusPx: 40,
      alpha: 0.25,
    });

    // ringRadiusPx at float 3 and the stroke opacity at 4: the layout vertex.wesl reads.
    const selWrite = device.calls.writeBuffer.find(
      (w) => w.buffer.label === 'selection-ring-selection',
    );
    expect(Array.from((selWrite!.data as Float32Array).slice(0, 5))).toEqual([1, 2, 3, 40, 0.25]);
    expect(commandsNamed(commands, 'setPipeline')[0]!.args[0]).toBe(view.pipelines.plain);
    expect(commandsNamed(commands, 'draw').map((c) => c.args)).toEqual([[6, 1, 0, 0]]);
  });
});
