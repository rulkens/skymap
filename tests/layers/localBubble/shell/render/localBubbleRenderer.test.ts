import { describe, it, expect } from 'vitest';
import { createLocalBubbleRenderer } from '../../../../../src/layers/localBubble/shell/render/localBubbleRenderer';
import type { ShellMesh } from '../../../../../src/layers/localBubble/@types/ShellMesh';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

const meshOf = (dtype: 'f16' | 'f32'): ShellMesh =>
  ({
    dtype,
    frame: 'equatorial-cartesian',
    centrePc: [0, 0, 0],
    positions: dtype === 'f32' ? new Float32Array(12) : new Uint16Array(12),
    normals: dtype === 'f32' ? new Float32Array(12) : new Uint16Array(12),
    indices: new Uint32Array([0, 1, 2]),
  }) as unknown as ShellMesh;

describe('createLocalBubbleRenderer', () => {
  it.each(['f16', 'f32'] as const)('draws a %s mesh through its own pipeline', async (dtype) => {
    const device = fakeGpuDevice();
    const renderer = await createLocalBubbleRenderer(device, 'rgba16float');
    renderer.upload(meshOf(dtype));
    await compiled(device, ...renderer.pipelineSpecs());
    const pass = device
      .createCommandEncoder()
      .beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);
    renderer.draw(pass, new Float32Array(16), [0, 0, 0], 1);

    const commands = device.calls.passes[0]!.commands;
    const used = commands.find((c) => c.method === 'setPipeline')!.args[0] as { label: string };
    expect(used.label).toBe(`local-bubble-pipeline-${dtype}`);
    expect(commands.some((c) => c.method === 'drawIndexed')).toBe(true);
  });
});
