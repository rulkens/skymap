/**
 * Black-hole marker glints as data: the additive depthless pipeline profile (the hdr target
 * has no depth attachment), the instance layout handed to the pipeline, and drawBodyGlints
 * clamping count to the buffer.
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { commandsNamed, fakeRenderPass } from '../../../../../helpers/gpu/fakePass';
import { createBodyGlintRenderer } from '../../../../../../src/services/gpu/renderers/bodies/render/bodyGlintRenderer';
import { drawBodyGlints } from '../../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyGlints';
import { MAX_GLINTS } from '../../../../../../src/services/gpu/renderers/bodies/data/maxGlints.constants';
import { BODY_GLINT_VERTEX_LAYOUT } from '../../../../../../src/services/gpu/renderers/bodies/render/layouts/bodyGlintVertexLayout';
import { BLACK_HOLES } from '../../../../../../src/layers/blackHoles/markers/data/blackHoles';
import { ready } from '../../../../../../src/services/gpu/ready';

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

  it('hands the pipeline the instance layout read from the vertex shader', async () => {
    const { device } = await readyGlints();
    const layout = Array.from(device.calls.createRenderPipelineAsync[0]!.vertex.buffers!)[0]!;
    expect(layout).toMatchObject({
      arrayStride: BODY_GLINT_VERTEX_LAYOUT[0].arrayStride,
      stepMode: 'instance',
      attributes: BODY_GLINT_VERTEX_LAYOUT[0].attributes,
    });
  });
});

describe('drawBodyGlints', () => {
  it('has room for every black hole marker', () => {
    expect(BLACK_HOLES.length).toBeLessThanOrEqual(MAX_GLINTS);
  });

  it('draws 6 x count, clamps count to the cap, and no-ops a zero count', async () => {
    const { device, view } = await readyGlints();
    const draws = (count: number) => {
      const { pass, commands } = fakeRenderPass(device);
      drawBodyGlints(
        pass,
        view,
        Array.from({ length: count }, () => ({
          position: [0, 0, 0],
          color: [1, 1, 1],
          brightness: 1,
        })),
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
