import { fake } from '../../../../helpers/fake';
import { describe, it, expect } from 'vitest';
import { createLocalBubbleRenderer } from '../../../../../src/layers/localBubble/shell/render/localBubbleRenderer';
import { drawLocalBubble } from '../../../../../src/layers/localBubble/shell/render/draw/drawLocalBubble';
import { uploadLocalBubbleMesh } from '../../../../../src/layers/localBubble/shell/render/jobs/uploadLocalBubbleMesh';
import { clearLocalBubbleMesh } from '../../../../../src/layers/localBubble/shell/render/jobs/clearLocalBubbleMesh';
import type { ShellMesh } from '../../../../../src/layers/localBubble/@types/ShellMesh';
import { ready } from '../../../../../src/services/gpu/ready';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

const meshOf = (dtype: 'f16' | 'f32'): ShellMesh =>
  fake<ShellMesh>({
    dtype,
    frame: 'galactic',
    centrePc: [0, 0, 0],
    positions: dtype === 'f32' ? new Float32Array(12) : new Uint16Array(12),
    normals: dtype === 'f32' ? new Float32Array(12) : new Uint16Array(12),
    indices: new Uint32Array([0, 1, 2]),
  });

async function build() {
  const device = fakeGpuDevice();
  const renderer = createLocalBubbleRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, renderer, bubble: ready(device, renderer)! };
}

describe('localBubble', () => {
  it.each(['f16', 'f32'] as const)('draws a %s mesh through its own pipeline', async (dtype) => {
    const { device, renderer, bubble } = await build();
    const mesh = meshOf(dtype);
    await uploadLocalBubbleMesh(renderer, mesh);
    const { pass, commands } = fakeRenderPass(device);
    drawLocalBubble(pass, bubble, mesh, new Float32Array(16), [0, 0, 0], 1);

    expect(commandsNamed(commands, 'setPipeline')[0]!.args[0]).toBe(bubble.pipelines[dtype]);
    expect(commandsNamed(commands, 'drawIndexed')[0]!.args[0]).toBe(3);
  });

  it('draws nothing before an upload and after a clear', async () => {
    const { device, renderer, bubble } = await build();
    const mesh = meshOf('f32');
    const draws = () => {
      const { pass, commands } = fakeRenderPass(device);
      drawLocalBubble(pass, bubble, mesh, new Float32Array(16), [0, 0, 0], 1);
      return commandsNamed(commands, 'drawIndexed').length;
    };
    expect(draws()).toBe(0);
    await uploadLocalBubbleMesh(renderer, mesh);
    expect(draws()).toBe(1);
    await clearLocalBubbleMesh(renderer);
    expect(draws()).toBe(0);
  });
});
