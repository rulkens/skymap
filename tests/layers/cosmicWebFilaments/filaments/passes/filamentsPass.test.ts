import { fake } from '../../../../helpers/fake';
/**
 * filamentsPass — the handed value reaches the fade block as its opacity, and the SlabView
 * (not ctx.vp/ctx.canvasSize) is what the draw is threaded with.
 */
import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createFilamentRenderer } from '../../../../../src/layers/cosmicWebFilaments/filaments/render/filamentRenderer';
import { uploadFilaments } from '../../../../../src/layers/cosmicWebFilaments/filaments/render/jobs/uploadFilaments';
import { ready } from '../../../../../src/services/gpu/ready';
import type { FilamentCloud } from '../../../../../src/layers/cosmicWebFilaments/@types/FilamentCloud';
import type { Mat4 } from 'wgpu-matrix';
import { filamentsPass } from '../../../../../src/layers/cosmicWebFilaments/filaments/passes/filamentsPass';
import { COSMO, slabViewOf } from '../../../../../src/services/engine/frame/slabs';
import { makeCosmoSlab } from '../../../../fixtures/makeCosmoSlab';
import { STRONG_RECESSION } from '../../../../../src/data/strongRecession';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { CosmicWebFilamentsRuntime } from '../../../../../src/layers/cosmicWebFilaments/@types/CosmicWebFilamentsRuntime';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';

function makeCtx(focusBlend: number): FrameView {
  const vp = new Float32Array(16) as unknown as Mat4;
  const cosmoSlab: Slab = makeCosmoSlab({ vp: Float64Array.from(vp as unknown as Float32Array) });
  return fake<FrameView>({
    snapshot: {
      isReady: true,
      nowMs: 0,
      simDays: 0,
      focusBlend,
      focusPickId: null,
      focus: {
        center: [0, 0, 0] as Readonly<[number, number, number]>,
        apparentRadiusMpc: 1,
        physicalRadiusMpc: 0,
        blend: focusBlend,
      },
      renderTargets: {} as never,
      renderedTargets: new Set<string>(),
    },
    viewSlot: 0,
    viewKind: 'frame',
    // Nothing in this file reads bodyPose.
    bodyPose: () => null,
    cam: {} as never,
    vp,
    slabs: [cosmoSlab, cosmoSlab],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, 5] as Readonly<[number, number, number]>,
    drawPxPerRad: 720,
  });
}

function makeState(filamentsOverrides: Partial<{ intensity: number }> = {}): EngineState {
  return fake<EngineState>({
    settings: { cosmicWebFilaments: { enabled: true, intensity: 1, ...filamentsOverrides } },
  });
}

const CLOUD = fake<FilamentCloud>({
  vertexCount: 2,
  stripCount: 1,
  vertices: new Float32Array([0, 0, 0, 0, 1, 1, 1, 1]),
  stripOffsets: new Uint32Array([0, 2]),
});

/** The pass over a real renderer on the fake device: `drawn` is the uniform and fade words it wrote. */
async function draw(ctx: FrameView, state: EngineState, handed: number) {
  const device = fakeGpuDevice();
  const renderer = createFilamentRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  await uploadFilaments(renderer, CLOUD);
  const view = slabViewOf(ctx, COSMO);
  const { pass } = fakeRenderPass(device);
  filamentsPass(fake<CosmicWebFilamentsRuntime>({ renderer, slot: {} })).draw({
    pass,
    view,
    ctx,
    state,
    renderers: { skeleton: ready(device, renderer)! },
    fade: handed,
    sampled: {},
    sampledDepth: null,
  });
  const written = (buffer: GPUBuffer) =>
    device.calls.writeBuffer.find((w) => w.buffer === buffer)!.data as Float32Array;
  return {
    uniforms: written(renderer.resources.uniforms),
    opacity: written(renderer.resources.fade)[0]!,
    view,
  };
}

describe('filamentsPass draw', () => {
  it('draws at the handed value', async () => {
    expect((await draw(makeCtx(0), makeState(), 0.4)).opacity).toBeCloseTo(0.4);
  });

  it('draws at the handed value times its recession', async () => {
    expect((await draw(makeCtx(1), makeState(), 1)).opacity).toBeCloseTo(STRONG_RECESSION);
  });

  it('threads the SlabView viewport and the intensity setting rather than ctx.canvasSize', async () => {
    const ctx = makeCtx(0);
    const { uniforms, view } = await draw(ctx, makeState({ intensity: 0.7 }), 1);
    expect([...uniforms.subarray(16, 18)]).toEqual([...view.viewportPx]);
    expect(uniforms[18]).toBe(ctx.drawPxPerRad);
    expect(uniforms[20]).toBe(1.5); // line halfwidth (FILAMENT_LINE_HALFWIDTH_PX)
    expect(uniforms[21]).toBeCloseTo(0.7);
  });

  it('stays enabled whatever its switch says: the fade gate alone decides', () => {
    // The pass must keep drawing through a fade-out tail, after the switch went
    // off; `gatePassByFade` skips it once the handed value reaches 0.
    const state = fake<EngineState>({
      settings: { cosmicWebFilaments: { enabled: false, intensity: 1 } },
    });
    const ctx = makeCtx(0);
    const pass = filamentsPass(fake<CosmicWebFilamentsRuntime>({ renderer: {}, slot: {} }));
    expect(
      pass.enabled({ state, ctx, view: slabViewOf(ctx, COSMO), fade: 0.4, sampledDepth: null }),
    ).toBe(true);
  });
});
