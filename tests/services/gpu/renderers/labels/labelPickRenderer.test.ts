import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import type { PickWindow } from '../../../../../src/@types/engine/frame/PickWindow';
import { createLabelPickRenderer } from '../../../../../src/services/gpu/renderers/labels/render/labelPickRenderer';
import { drawLabelPicks } from '../../../../../src/services/gpu/renderers/labels/render/draw/drawLabelPicks';
import { ready } from '../../../../../src/services/gpu/ready';

// The uniform and instance bytes are the renderer's only observable output, so the fake
// device's recorded writes are read back by buffer label.
async function build() {
  const device = fakeGpuDevice();
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const renderer = createLabelPickRenderer(device, 'depth24plus', false);
  await compiled(device, ...Object.values(renderer.pipelines));
  const view = ready(device, renderer)!;
  const lastWrite = (label: string) => {
    const write = device.calls.writeBuffer.filter((w) => w.buffer.label === label).at(-1)!;
    const data = write.data as ArrayBufferView | ArrayBuffer;
    return new Float32Array(ArrayBuffer.isView(data) ? data.buffer : data);
  };
  return { view, pass, lastWrite };
}

const QUAD = { rect: { x0: 5, y0: 15, x1: 15, y1: 25 }, packedId: 7 };

describe('labelPickRenderer', () => {
  it('draw translates every rect by the window origin', async () => {
    const { view, pass, lastWrite } = await build();
    const window: PickWindow = { originPx: [10, 20], sizePx: [1, 1] };
    drawLabelPicks(pass, view, [QUAD], window);
    const f32 = lastWrite('label-pick-instance-vbo');
    expect(Array.from(f32.subarray(0, 4))).toEqual([-5, -5, 5, 5]);
  });

  it('draw writes the window size as the viewport uniform', async () => {
    const { view, pass, lastWrite } = await build();
    const window: PickWindow = { originPx: [10, 20], sizePx: [1, 1] };
    drawLabelPicks(pass, view, [QUAD], window);
    const f32 = lastWrite('label-pick-uniform');
    expect(Array.from(f32.subarray(0, 2))).toEqual([1, 1]);
  });
});
