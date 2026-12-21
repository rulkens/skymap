/** The figures as data: the instance buffer follows the artifact, and each frame's write is camera-relative. */

import { describe, it, expect } from 'vitest';
import { mat4 } from 'wgpu-matrix';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createConstellationRenderer } from '../../../../../src/layers/constellations/figures/render/constellationRenderer';
import { drawConstellations } from '../../../../../src/layers/constellations/figures/render/draw/drawConstellations';
import { clearConstellations } from '../../../../../src/layers/constellations/figures/render/jobs/clearConstellations';
import { uploadConstellations } from '../../../../../src/layers/constellations/figures/render/jobs/uploadConstellations';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { ready } from '../../../../../src/services/gpu/ready';
import type { ConstellationsArtifact } from '../../../../../src/layers/constellations/figures/@types/ConstellationsArtifact';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

const ARTIFACT: ConstellationsArtifact = {
  version: 1,
  constellations: [
    {
      name: 'Test',
      labelAnchorPc: [0, 0, 0],
      segments: [{ aPc: [1, 2, 3], aAppMag: 0.5, bPc: [4, 5, 6], bAppMag: 1.5 }],
    },
  ],
};

async function build() {
  const device = fakeGpuDevice();
  const renderer = createConstellationRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  const figures = ready(device, renderer)!;
  const draw = (camPos: Vec3 = [0, 0, 0]) => {
    const { pass, commands } = fakeRenderPass(device);
    drawConstellations(
      pass,
      figures,
      ARTIFACT,
      mat4.identity() as Float32Array,
      [1, 1],
      1,
      1,
      1,
      1,
      camPos,
      [1, 1, 1],
    );
    return commandsNamed(commands, 'drawIndexed');
  };
  return { device, renderer, draw };
}

describe('constellation renderer', () => {
  it('draws one instance per segment after an upload, and nothing before or after a clear', async () => {
    const { renderer, draw } = await build();
    expect(draw()).toHaveLength(0);
    await uploadConstellations(renderer, ARTIFACT);
    expect(draw()[0]!.args).toEqual([6, 1]);
    await clearConstellations(renderer);
    expect(draw()).toHaveLength(0);
  });

  it('leaves an artifact with no segments undrawn', async () => {
    const { renderer, draw } = await build();
    await uploadConstellations(renderer, { version: 1, constellations: [] });
    expect(renderer.resources.instances.current).toBeNull();
    expect(draw()).toHaveLength(0);
  });

  // The precision seam: endpoints are re-expressed (absolute - camPos) every frame, with the
  // apparent magnitudes untouched, to pair with the caller's f64-rebased vp.
  it('uploads endpoints as (absolute - camPos) with magnitudes untouched', async () => {
    const { device, renderer, draw } = await build();
    await uploadConstellations(renderer, ARTIFACT);
    const PC = SCALE_UNITS.PC_TO_MPC;
    const camPos: Vec3 = [0.5 * PC, 1 * PC, 1.5 * PC];
    device.calls.writeBuffer.length = 0;
    draw(camPos);

    const write = device.calls.writeBuffer.find(
      (w) => w.buffer === renderer.resources.instances.current,
    )!;
    const data = write.data as Float32Array;
    expect(data[0]).toBeCloseTo(1 * PC - camPos[0], 12);
    expect(data[1]).toBeCloseTo(2 * PC - camPos[1], 12);
    expect(data[2]).toBeCloseTo(3 * PC - camPos[2], 12);
    expect(data[3]).toBe(Math.fround(0.5));
    expect(data[4]).toBeCloseTo(4 * PC - camPos[0], 12);
    expect(data[7]).toBe(Math.fround(1.5));
  });
});
