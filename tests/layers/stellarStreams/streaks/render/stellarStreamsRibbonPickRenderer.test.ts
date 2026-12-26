import { describe, expect, it } from 'vitest';

import { drawStellarStreamsRibbons } from '../../../../../src/layers/stellarStreams/streaks/render/draw/drawStellarStreamsRibbons';
import { uploadStellarStreamRibbons } from '../../../../../src/layers/stellarStreams/streaks/render/jobs/uploadStellarStreamRibbons';
import { ready } from '../../../../../src/services/gpu/ready';
import { createStellarStreamsRibbonPickRenderer } from '../../../../../src/layers/stellarStreams/streaks/render/stellarStreamsRibbonPickRenderer';
import { STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT } from '../../../../../src/layers/stellarStreams/streaks/render/layouts/stellarStreamsRibbonPickVertexLayout';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { GD_1, SAGITTARIUS, SHORT } from '../../fixtures/streamMeta';
import VERTEX from '../../../../../src/services/gpu/shaders/selectionRing/vertex.wesl?static';
import { packPickWord } from '../../../../../src/data/selectionEncoding';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

// The generated struct size: the one place the camera prefix's byte count lives.
const CAMERA_BYTES = VERTEX.structs.CameraUniforms.uniform.size;

async function setup() {
  const device = fakeGpuDevice();
  const renderer = createStellarStreamsRibbonPickRenderer(device);
  await compiled(device, ...Object.values(renderer.pipelines));
  const ribbons = ready(device, renderer)!;
  // Sagittarius 2 segments, GD-1 1, a one-point stream none, Pal 5 1.
  const meta = [SAGITTARIUS, GD_1, { ...GD_1, centrelineMpc: [GD_1.anchorMpc] }, SHORT];
  await uploadStellarStreamRibbons(renderer, meta);
  const bytes = device.calls.writeBuffer[0]!.bytes!;
  const records = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const draws = () =>
    device.calls.passes[0]!.commands.filter((c) => c.method === 'draw').map((c) => c.args);
  const draw = (focusedStream: number) =>
    drawStellarStreamsRibbons(
      pass,
      ribbons,
      meta,
      new Float32Array(16),
      [8, 8],
      100,
      [0, 0, 0],
      focusedStream,
      7,
    );
  return { records, draws, draw, writes: device.calls.writeBuffer };
}

describe('createStellarStreamsRibbonPickRenderer', () => {
  it('each segment names its own stream, in meta order', async () => {
    const { records } = await setup();
    const u32 = new Uint32Array(records);
    const LANES = STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT[0].arrayStride / 4;
    const streams = Array.from({ length: u32.length / LANES }, (_, i) => u32[i * LANES + 7]);
    expect(streams).toEqual([0, 0, 1, 3]);
  });

  it('draws every segment at rest, and the focused stream’s run alone under its focus', async () => {
    const { draws, draw } = await setup();
    draw(-1);
    draw(1);
    draw(3);
    expect(draws()).toEqual([
      [4, 4, 0, 0],
      [4, 1, 0, 2],
      [4, 1, 0, 3],
    ]);
  });

  it('a focused stream with no segments stamps nothing', async () => {
    const { draws, draw } = await setup();
    draw(2);
    expect(draws()).toHaveLength(0);
  });

  it('writes the pick base and the width floor where ribbonPick/vertex.wesl reads them', async () => {
    const { draw, writes } = await setup();
    draw(-1);
    const block = writes.at(-1)!.data as Float32Array;
    // `Uniforms`: eye xyz at byte 80, minHalfWidthPx at 92, pickBase (u32) at 96; 112 bytes.
    const eye = CAMERA_BYTES / 4;
    expect(block.byteLength).toBe(112);
    expect(block[eye + 3]).toBe(2);
    expect(new Uint32Array(block.buffer)[eye + 4]).toBe(packPickWord(7, 0));
  });
});
