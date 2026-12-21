/**
 * The shell is a CLOSED sphere: `cullMode: 'back'` culls every triangle once the camera moves
 * inside it, with no fallback. Pinned: a second, front-cull pipeline sharing every other state,
 * selected by drawCloudShell's `inside` argument (swapped for a mirrored view).
 */

import { describe, it, expect, vi } from 'vitest';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { descriptorOf, fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createCloudShellRenderer } from '../../../../../src/layers/body/clouds/render/cloudShellRenderer';
import { drawCloudShell } from '../../../../../src/layers/body/clouds/render/draw/drawCloudShell';
import { ready } from '../../../../../src/services/gpu/ready';

vi.mock('../../../../../src/utils/gpu/writeUniforms', () => ({ writeUniforms: vi.fn() }));

const OPTS = { targetFormat: 'rgba16float', depthFormat: 'depth32float', reversedZ: true } as const;
const isShell = (d: GPURenderPipelineDescriptor) => d.label?.startsWith('cloudShell-pipeline');

describe('createCloudShellRenderer', () => {
  it('builds two shell pipelines identical except cullMode', async () => {
    const device = fakeGpuDevice();
    const shell = createCloudShellRenderer(device, OPTS);
    await compiled(device, ...Object.values(shell.pipelines));
    const pipelines = device.calls.createRenderPipelineAsync.filter(isShell);
    expect(pipelines).toHaveLength(2);
    const [outside, inside] = pipelines as [
      GPURenderPipelineDescriptor,
      GPURenderPipelineDescriptor,
    ];
    expect(inside.vertex).toEqual(outside.vertex);
    expect(inside.fragment).toEqual(outside.fragment);
    expect(inside.depthStencil).toEqual(outside.depthStencil);
    expect(outside.primitive!.cullMode).toBe('back');
    expect(inside.primitive!.cullMode).toBe('front');
  });

  it('draws front-cull inside and back-cull outside, swapped in a mirrored view', async () => {
    const device = fakeGpuDevice();
    const shell = createCloudShellRenderer(device, OPTS);
    await compiled(device, ...Object.values(shell.pipelines));
    const view = ready(device, shell)!;
    const { pass, commands } = fakeRenderPass(device);
    const u = {} as never;

    drawCloudShell(pass, view, u, false, false);
    drawCloudShell(pass, view, u, true, false);
    drawCloudShell(pass, view, u, false, true);
    drawCloudShell(pass, view, u, true, true);

    const culls = commandsNamed(commands, 'setPipeline').map(
      (c) => descriptorOf<GPURenderPipelineDescriptor>(c.args[0] as object).primitive?.cullMode,
    );
    expect(culls).toEqual(['back', 'front', 'front', 'back']);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(4);
  });
});
