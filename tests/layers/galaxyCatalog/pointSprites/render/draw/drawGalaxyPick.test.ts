/** drawGalaxyPick: the pick uniform goes to the renderer's OWN buffer, once, as a pick image. */

import { describe, expect, it } from 'vitest';
import type { Mat4 } from 'wgpu-matrix';
import { createGalaxyPickRenderer } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPickRenderer';
import { drawGalaxyPick } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/draw/drawGalaxyPick';
import { GALAXY_POINT_UNIFORM_LAYOUT } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/uniforms/galaxyPointUniforms';
import { ready } from '../../../../../../src/services/gpu/ready';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { focusBindGroupOf } from '../../../../../helpers/gpu/focusBindGroupOf';
import { fakeRenderPass, commandsNamed } from '../../../../../helpers/gpu/fakePass';

const VALUES = {
  pointSizePx: 5,
  brightness: 1,
  selectedPacked: 0xffffffff,
  camPosWorld: [0, 0, 0] as const,
  pxPerRad: 1,
  provenance: {
    orientation: { highlight: false, filter: 'all' as const },
    size: { highlight: false, filter: 'all' as const },
  },
  biasMode: 0,
  absMagLimit: 0,
  depthFadeEnabled: false,
  sbScale: 8,
  sbMax: 30,
  falloffStrength: 0.8,
  pxFadeStart: 0,
  pxFadeEnd: 0,
};

describe('drawGalaxyPick', () => {
  it('uploads one pick image (pickPass = 1) to its own buffer and draws every source it is given', async () => {
    const device = fakeGpuDevice();
    const pickRenderer = createGalaxyPickRenderer(device, { reversedZ: false });
    await compiled(device, ...Object.values(pickRenderer.pipelines));
    const pick = ready(device, pickRenderer)!;
    const { pass, commands } = fakeRenderPass(device);
    const buffer = (label: string) =>
      device.createBuffer({ label, size: 64, usage: GPUBufferUsage.VERTEX });
    device.calls.writeBuffer.length = 0;

    drawGalaxyPick(
      pass,
      pick,
      [
        { source: 'sdss', vertexBuffer: buffer('vbA'), count: 10, sourceBuffer: buffer('sA') },
        { source: '2mrs', vertexBuffer: buffer('vbB'), count: 20, sourceBuffer: buffer('sB') },
      ],
      new Float32Array(16) as unknown as Mat4,
      [800, 600],
      VALUES,
      focusBindGroupOf(device),
    );

    expect(device.calls.writeBuffer).toHaveLength(1);
    const write = device.calls.writeBuffer[0]!;
    expect(write.buffer).toBe(pickRenderer.resources.uniforms);
    const pickPass = GALAXY_POINT_UNIFORM_LAYOUT.fields.pickPass!.offset / 4;
    expect(new Uint32Array((write.data as Float32Array).buffer)[pickPass]).toBe(1);
    expect(commandsNamed(commands, 'draw').map((c) => c.args)).toEqual([
      [3, 10],
      [3, 20],
    ]);
  });
});
