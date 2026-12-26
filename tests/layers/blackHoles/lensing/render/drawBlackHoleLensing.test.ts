import { describe, expect, it } from 'vitest';

import type { BlackHoleLensingUniformValues } from '../../../../../src/layers/blackHoles/lensing/@types/BlackHoleLensingUniformValues';
import { createBlackHoleLensingRenderer } from '../../../../../src/layers/blackHoles/lensing/render/blackHoleLensingRenderer';
import { drawBlackHoleLensing } from '../../../../../src/layers/blackHoles/lensing/render/draw/drawBlackHoleLensing';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';

const ZERO_VALUES: BlackHoleLensingUniformValues = {
  cam: { viewProj: new Float32Array(16), viewportPx: [0, 0], pxPerRad: 0 },
  schwarzschildRadiusM: 0,
  innerRs: 0,
  outerRs: 0,
  inclinationRad: 0,
  positionAngleRad: 0,
  flickerAmp: 0,
  flickerPhase: 0,
  lutMinImpactParamRs: 0,
  lutMaxImpactParamRs: 0,
  lutSampleCount: 0,
  bandAlpha: 0,
  anchorPosRelCamM: [0, 0, 0],
  diskScaleHeightRs: 0,
  edgeFadeStartFraction: 0,
  dopplerStrength: 0,
  emissionStrength: 0,
  edgeFadeEndRs: 0,
  emissionTint: [0, 0, 0],
  viewBasis: new Float32Array(9),
  frustumTan: [0, 0, 0, 0],
};

describe('drawBlackHoleLensing', () => {
  it('draws one fullscreen triangle, binding a group valid against the lens layout', async () => {
    const device = fakeGpuDevice();
    const renderer = createBlackHoleLensingRenderer(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    const { pass, commands } = fakeRenderPass(device);
    const cube = device.createTexture({ size: [4, 4, 6], format: 'rgba16float', usage: 0 });
    drawBlackHoleLensing(
      pass,
      ready(device, renderer)!,
      ZERO_VALUES,
      cube.createView({ dimension: 'cube' }),
    );
    expect(commandsNamed(commands, 'draw').map((c) => c.args)).toEqual([[3]]);
  });
});
