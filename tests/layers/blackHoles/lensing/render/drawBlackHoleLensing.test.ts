import { describe, expect, it } from 'vitest';

import { createBlackHoleLensingRenderer } from '../../../../../src/layers/blackHoles/lensing/render/blackHoleLensingRenderer';
import { drawBlackHoleLensing } from '../../../../../src/layers/blackHoles/lensing/render/draw/drawBlackHoleLensing';
import { BLACK_HOLE_LENSING_UNIFORM_FLOATS } from '../../../../../src/layers/blackHoles/lensing/render/packBlackHoleLensingUniforms';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';

describe('drawBlackHoleLensing', () => {
  it('draws one fullscreen triangle, binding a group valid against the lens layout', async () => {
    const device = fakeGpuDevice();
    const renderer = createBlackHoleLensingRenderer(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.specs));
    const { pass, commands } = fakeRenderPass(device);
    const cube = device.createTexture({ size: [4, 4, 6], format: 'rgba16float', usage: 0 });
    drawBlackHoleLensing(
      pass,
      ready(device, renderer)!,
      new Float32Array(BLACK_HOLE_LENSING_UNIFORM_FLOATS),
      cube.createView({ dimension: 'cube' }),
    );
    expect(commandsNamed(commands, 'draw').map((c) => c.args)).toEqual([[3]]);
  });
});
