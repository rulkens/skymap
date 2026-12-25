import { fake } from '../../../../helpers/fake';
/**
 * constellationsPass — the draw is gated on the slot holding an artifact; the slot commit's
 * job is the upload, never this pass's.
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createConstellationRenderer } from '../../../../../src/layers/constellations/figures/render/constellationRenderer';
import { uploadConstellations } from '../../../../../src/layers/constellations/figures/render/jobs/uploadConstellations';
import { ready } from '../../../../../src/services/gpu/ready';
import type { ConstellationsArtifact } from '../../../../../src/layers/constellations/figures/@types/ConstellationsArtifact';
import { constellationsPass } from '../../../../../src/layers/constellations/figures/passes/constellationsPass';
import { NEAR0, slabViewOf } from '../../../../../src/services/engine/frame/slabs';
import { makeSlab } from '../../../../fixtures/makeSlab';
import { STRONG_RECESSION } from '../../../../../src/data/strongRecession';
import type { ConstellationsRuntime } from '../../../../../src/layers/constellations/@types/ConstellationsRuntime';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';

function makeCtx(camPos: readonly [number, number, number], focusBlend = 0): FrameView {
  const near0Slab: Slab = makeSlab();
  return {
    viewSlot: 0,
    bodyPose: () => null,
    vp: new Float32Array(16),
    slabs: [near0Slab, near0Slab],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: camPos,
    drawPxPerRad: 720,
    fovYRad: (60 * Math.PI) / 180,
    snapshot: {
      nowMs: 0,
      simDays: 0,
      focusBlend,
      focusPickId: null,
      renderedTargets: new Set<string>(),
      focus: {
        center: [0, 0, 0] as Readonly<[number, number, number]>,
        apparentRadiusMpc: 1,
        physicalRadiusMpc: 0,
        blend: 0,
      },
      renderTargets: {} as never,
    },
  } as unknown as FrameView;
}

function makeState(): EngineState {
  return fake<EngineState>({
    settings: { constellations: { enabled: true, intensity: 1 } },
  });
}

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

/** The pass over a real renderer on the fake device; `slot` holds the artifact (or nothing). */
async function build(artifact: ConstellationsArtifact | null) {
  const device = fakeGpuDevice();
  const renderer = createConstellationRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  await uploadConstellations(renderer, ARTIFACT);
  const runtime = fake<ConstellationsRuntime>({
    renderer,
    slot: { current: () => artifact },
  });
  const figures = ready(device, renderer)!;
  const { pass, commands } = fakeRenderPass(device);
  return { device, renderer, figures, runtime, pass, commands };
}

describe('constellationsPass draw', () => {
  it('skips the draw call when the slot holds no artifact', async () => {
    const { runtime, pass, commands, figures } = await build(null);
    const ctx = makeCtx([0, 0, 0]);
    constellationsPass(runtime).draw({
      pass,
      view: slabViewOf(ctx, NEAR0),
      ctx,
      state: makeState(),
      renderers: { figures },
      fade: 1,
      sampled: {},
      sampledDepth: null,
    });
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(0);
  });

  it('draws once the slot holds the artifact', async () => {
    const { runtime, pass, commands, figures } = await build(ARTIFACT);
    const ctx = makeCtx([0, 0, 0]);
    constellationsPass(runtime).draw({
      pass,
      view: slabViewOf(ctx, NEAR0),
      ctx,
      state: makeState(),
      renderers: { figures },
      fade: 1,
      sampled: {},
      sampledDepth: null,
    });
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
  });

  it('draws at the handed value times its recession', async () => {
    const opacityAt = async (focusBlend: number): Promise<number> => {
      const { device, renderer, runtime, pass, figures } = await build(ARTIFACT);
      const ctx = makeCtx([0, 0, 0], focusBlend);
      constellationsPass(runtime).draw({
        pass,
        view: slabViewOf(ctx, NEAR0),
        ctx,
        state: makeState(),
        renderers: { figures },
        fade: 1,
        sampled: {},
        sampledDepth: null,
      });
      const fade = device.calls.writeBuffer.find((w) => w.buffer === renderer.resources.fade)!;
      return (fade.data as Float32Array)[0]!;
    };
    const full = await opacityAt(0);
    expect(full).toBeGreaterThan(0);
    expect(await opacityAt(1)).toBeCloseTo(full * STRONG_RECESSION);
  });
});
