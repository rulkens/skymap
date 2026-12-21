/**
 * Body glints as data: the additive depthless pipeline profile (the hdr target has no depth
 * attachment), the instance layout kept byte-exact with the vertex shader, and drawBodyGlints
 * clamping count to the buffer.
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { commandsNamed, fakeRenderPass } from '../../../../../helpers/gpu/fakePass';
import { createBodyGlintRenderer } from '../../../../../../src/services/gpu/renderers/bodies/render/bodyGlintRenderer';
import { drawBodyGlints } from '../../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyGlints';
import { MAX_GLINTS } from '../../../../../../src/services/gpu/renderers/bodies/data/maxGlints.constants';
import { ready } from '../../../../../../src/services/gpu/ready';
import { BODY_GLINT_INSTANCE_FLOATS as INSTANCE_FLOATS } from '../../../../../../src/data/rendering/bodyGlintInstanceFloats';

async function readyGlints() {
  const device = fakeGpuDevice();
  const renderer = createBodyGlintRenderer(device, 'rgba16float');
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, view: ready(device, renderer)! };
}

describe('createBodyGlintRenderer', () => {
  it('bakes the additive depthless profile: targetFormat + one/one blend, no depthStencil', async () => {
    const { device } = await readyGlints();
    const desc = device.calls.createRenderPipelineAsync[0]!;
    const target = Array.from(desc.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toMatchObject({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
    expect(desc.depthStencil).toBeUndefined();
  });

  it('keeps the instance layout byte-exact with bodyGlint/vertex.wesl: stride 28, offsets 0/12/24', async () => {
    const { device } = await readyGlints();
    const layout = Array.from(device.calls.createRenderPipelineAsync[0]!.vertex.buffers!)[0]!;
    expect(layout!.arrayStride).toBe(INSTANCE_FLOATS * 4);
    expect(layout!.stepMode).toBe('instance');
    expect(Array.from(layout!.attributes)).toEqual([
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
      { shaderLocation: 2, offset: 24, format: 'float32' },
    ]);
  });
});

describe('drawBodyGlints', () => {
  it('draws 6 x count, clamps count to the cap, and no-ops a zero count', async () => {
    const { device, view } = await readyGlints();
    const draws = (count: number) => {
      const { pass, commands } = fakeRenderPass(device);
      drawBodyGlints(
        pass,
        view,
        new Float32Array((count + 1) * INSTANCE_FLOATS),
        count,
        new Float32Array(16),
        [1920, 1080],
        1000,
      );
      return commandsNamed(commands, 'draw').map((c) => c.args);
    };
    expect(draws(0)).toEqual([]);
    expect(draws(2)).toEqual([[6, 2]]);
    expect(draws(MAX_GLINTS + 10)).toEqual([[6, MAX_GLINTS]]);
  });
});
