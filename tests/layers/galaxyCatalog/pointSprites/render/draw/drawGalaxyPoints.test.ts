/** drawGalaxyPoints: which sources draw, and that two view slots never share a uniform or fade buffer. */

import { describe, expect, it } from 'vitest';
import type { Mat4 } from 'wgpu-matrix';
import { createGalaxyPointRenderer } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPointRenderer';
import { drawGalaxyPoints } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/draw/drawGalaxyPoints';
import { uploadGalaxyCatalog } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog';
import { buildPointInterleavedBuffer } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/buildPointInterleavedBuffer';
import type { GalaxyPointDrawSettings } from '../../../../../../src/layers/galaxyCatalog/pointSprites/@types/GalaxyPointDrawSettings';
import type { GalaxyCatalogId } from '../../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import { ready } from '../../../../../../src/services/gpu/ready';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { focusBindGroupOf } from '../../../../../helpers/gpu/focusBindGroupOf';
import { fakeRenderPass, commandsNamed } from '../../../../../helpers/gpu/fakePass';
import { makeGalaxyCatalog } from '../../../../../fixtures/makeGalaxyCatalog';

const STATS = { magOffset: 0, medianAbsMag: -20.5 };

async function setup(sources: GalaxyCatalogId[]) {
  const device = fakeGpuDevice();
  const points = createGalaxyPointRenderer(device, { targetFormat: 'rgba16float' });
  for (const id of sources) {
    await uploadGalaxyCatalog(
      points,
      id,
      makeGalaxyCatalog(10, {
        objIDs: new BigUint64Array(10),
        diameterKpc: new Float32Array(10).fill(30),
      }),
      STATS,
      1,
      async (input) => buildPointInterleavedBuffer(input),
    );
  }
  await compiled(device, ...Object.values(points.pipelines));
  return { device, view: ready(device, points)! };
}

const settings = (
  device: GPUDevice,
  viewSlot: number,
  fadeOpacityOf: GalaxyPointDrawSettings['fadeOpacityOf'],
): GalaxyPointDrawSettings => ({
  pointSizePx: 1,
  brightness: 1,
  selectedPacked: 0xffffffff,
  camPosWorld: [0, 0, 0],
  pxPerRad: 1,
  provenance: {
    orientation: { highlight: false, filter: 'all' },
    size: { highlight: false, filter: 'all' },
  },
  biasMode: 0,
  absMagLimit: 0,
  depthFadeEnabled: false,
  sbScale: 8,
  sbMax: 30,
  falloffStrength: 0.8,
  pxFadeStart: 0,
  pxFadeEnd: 0,
  focusBindGroup: focusBindGroupOf(device),
  fadeOpacityOf,
  viewSlot,
});
const VP = new Float32Array(16) as unknown as Mat4;

describe('drawGalaxyPoints', () => {
  it('skips a source whose fade opacity is exactly 0 and draws the rest', async () => {
    const { device, view } = await setup(['sdss', 'glade']);
    const { pass, commands } = fakeRenderPass(device);
    drawGalaxyPoints(
      pass,
      view,
      VP,
      [800, 600],
      settings(device, 0, (s) => (s === 'sdss' ? 0 : 0.5)),
    );
    expect(commandsNamed(commands, 'draw').map((c) => c.args[1])).toEqual([10]);
  });

  it('draws nothing with no catalog loaded', async () => {
    const { device, view } = await setup([]);
    const { pass, commands } = fakeRenderPass(device);
    drawGalaxyPoints(
      pass,
      view,
      VP,
      [800, 600],
      settings(device, 0, () => 1),
    );
    expect(commandsNamed(commands, 'draw')).toEqual([]);
  });

  it('two view slots in one submit bind different @group(0) and @group(1) buffers', async () => {
    const { device, view } = await setup(['sdss']);
    const { pass, commands } = fakeRenderPass(device);
    drawGalaxyPoints(
      pass,
      view,
      VP,
      [256, 256],
      settings(device, 1, () => 1),
    );
    drawGalaxyPoints(
      pass,
      view,
      VP,
      [256, 256],
      settings(device, 2, () => 1),
    );
    const groupAt = (index: number) =>
      commandsNamed(commands, 'setBindGroup')
        .filter((c) => c.args[0] === index)
        .map((c) => c.args[1]);
    expect(groupAt(0)[0]).not.toBe(groupAt(0)[1]);
    expect(groupAt(1)[0]).not.toBe(groupAt(1)[1]);
  });
});
