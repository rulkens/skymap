import { fake } from '../../../../helpers/fake';
import { describe, expect, it } from 'vitest';

import { drawStellarStreams } from '../../../../../src/layers/stellarStreams/streaks/render/draw/drawStellarStreams';
import { uploadStellarStreams } from '../../../../../src/layers/stellarStreams/streaks/render/jobs/uploadStellarStreams';
import { ready } from '../../../../../src/services/gpu/ready';
import { createStellarStreamsRenderer } from '../../../../../src/layers/stellarStreams/streaks/render/stellarStreamsRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import VERTEX from '../../../../../src/services/gpu/shaders/selectionRing/vertex.wesl?static';
import { STELLAR_STREAMS_LOOKS } from '../../../../../src/layers/stellarStreams/streaks/data/stellarStreamsLooks';
import type { StellarStreamsLook } from '../../../../../src/layers/stellarStreams/streaks/@types/StellarStreamsLook';
import type { StellarStreamsFocus } from '../../../../../src/layers/stellarStreams/streaks/@types/StellarStreamsFocus';
import type { StellarStreamsPayload } from '../../../../../src/layers/stellarStreams/catalog/@types/StellarStreamsPayload';
import { STELLAR_STREAMS_RECORD_F32 } from '../../../../../src/layers/stellarStreams/catalog/data/stellarStreamsFormat.constants';
import { STELLAR_STREAMS_VERTEX_LAYOUT } from '../../../../../src/layers/stellarStreams/streaks/render/layouts/stellarStreamsVertexLayout';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

// The generated struct size: the one place the camera prefix's byte count lives.
const CAMERA_BYTES = VERTEX.structs.CameraUniforms.uniform.size;

// `Uniforms` in streaks/io.wesl: eye xyz after the camera prefix, then the look lanes.
const INTENSITY = CAMERA_BYTES / 4 + 3;

async function setup() {
  const device = fakeGpuDevice();
  const renderer = createStellarStreamsRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  const streams = ready(device, renderer)!;
  await uploadStellarStreams(
    renderer,
    fake<StellarStreamsPayload>({
      records: new Float32Array(10),
      particleCount: 1,
    }),
  );
  device.calls.writeBuffer.length = 0;
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const draws = () => device.calls.passes[0]!.commands.filter((c) => c.method === 'draw');
  const draw = (
    which: 'streak' | 'haze',
    look: StellarStreamsLook,
    opacity: number,
    focus: StellarStreamsFocus = { recede: 1, focusedStream: -1, focusBoost: 1 },
  ) =>
    drawStellarStreams(
      pass,
      streams,
      which,
      new Float32Array(16),
      [8, 8],
      100,
      [0, 0, 0],
      0,
      look,
      opacity,
      focus,
    );
  return { writes: device.calls.writeBuffer, draws, draw };
}

describe('createStellarStreamsRenderer draw', () => {
  it("writes the haze look's lanes into its own block, apart from the streak's", async () => {
    const { writes, draws, draw } = await setup();
    const { streak, haze } = STELLAR_STREAMS_LOOKS;
    draw('streak', streak, 1);
    draw('haze', haze, 0.5);

    expect(draws()).toHaveLength(2);
    const [streakWrite, hazeWrite] = writes;
    // One block per look: two writes into one buffer before submit keep only the last.
    expect(hazeWrite!.buffer).not.toBe(streakWrite!.buffer);
    const lanes = Array.from((hazeWrite!.data as Float32Array).subarray(INTENSITY, INTENSITY + 6));
    expect(lanes).toEqual(
      [haze.intensity * 0.5, haze.sizeScale, haze.stretch, haze.minPx, 0, haze.flow].map(
        Math.fround,
      ),
    );
  });

  it('writes the focused stream, the recede factor and the focus boost after the look lanes, where the WGSL reads them', async () => {
    const { writes, draw } = await setup();
    draw('streak', STELLAR_STREAMS_LOOKS.streak, 1, {
      recede: 0.15,
      focusedStream: 12,
      focusBoost: 2.5,
    });
    const block = writes[0]!.data as Float32Array;
    // focusedStream at byte 116, recede at 120, focusBoost at 124: the 128-byte block's last lanes.
    expect(Array.from(block.subarray(INTENSITY + 6, INTENSITY + 9))).toEqual(
      [12, 0.15, 2.5].map(Math.fround),
    );
    expect(block.byteLength).toBe(128);
  });

  it('draws nothing when the look or the fade is 0', async () => {
    const { writes, draws, draw } = await setup();
    draw('haze', { ...STELLAR_STREAMS_LOOKS.haze, intensity: 0 }, 1);
    draw('haze', STELLAR_STREAMS_LOOKS.haze, 0);
    expect(draws()).toHaveLength(0);
    expect(writes).toHaveLength(0);
  });
});

describe('the STRM record', () => {
  it('is as wide as the vertex layout the particle buffer is read through', () => {
    expect(STELLAR_STREAMS_VERTEX_LAYOUT[0].arrayStride).toBe(STELLAR_STREAMS_RECORD_F32 * 4);
  });
});
