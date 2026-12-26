import { fake } from '../../../../helpers/fake';
import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';
import { createStellarStreamsRenderer } from '../../../../../src/layers/stellarStreams/streaks/render/stellarStreamsRenderer';
import { uploadStellarStreams } from '../../../../../src/layers/stellarStreams/streaks/render/jobs/uploadStellarStreams';
import type { StellarStreamsPayload } from '../../../../../src/layers/stellarStreams/catalog/@types/StellarStreamsPayload';

import { stellarStreamsHazePass } from '../../../../../src/layers/stellarStreams/streaks/passes/stellarStreamsHazePass';
import { initialState } from '../../../../../src/layers/stellarStreams/state/stellarStreams/initialState';
import type { StellarStreamsRuntime } from '../../../../../src/layers/stellarStreams/@types/StellarStreamsRuntime';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';

const STATE = fake<PassState>({ settings: { stellarStreams: initialState } });
const CTX = fake<FrameView>({
  drawPxPerRad: 1000,
  canvasSize: { width: 1280, height: 720 },
  snapshot: { nowMs: 0, renderTargets: { sizeOf: () => ({ width: 640, height: 360 }) } },
});
const VIEW = fake<SlabView>({
  slab: { vp: new Float64Array(16) },
  camPos: [0, 0, 0],
  viewportPx: [1280, 720],
});

describe('stellarStreamsHazePass', () => {
  it("draws the haze in the target's pixels: its size, and pxPerRad scaled to its height", async () => {
    const device = fakeGpuDevice();
    const renderer = createStellarStreamsRenderer(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    await uploadStellarStreams(
      renderer,
      fake<StellarStreamsPayload>({
        records: new Float32Array(10),
        particleCount: 1,
      }),
    );
    device.calls.writeBuffer.length = 0;
    const runtime = fake<StellarStreamsRuntime>({ renderer, meta: () => null });
    const { pass } = fakeRenderPass(device);
    stellarStreamsHazePass(runtime).draw({
      pass,
      view: VIEW,
      ctx: CTX,
      state: STATE,
      renderers: { streams: ready(device, renderer)! },
      fade: 1,
      sampled: {},
      sampledDepth: null,
    });
    const words = device.calls.writeBuffer[0]!.data as Float32Array;
    // The camera prefix: viewportPx at f32 16..17, pxPerRad at 18.
    expect(Array.from(words.subarray(16, 18))).toEqual([640, 360]);
    expect(words[18]).toBe(500);
  });
});
