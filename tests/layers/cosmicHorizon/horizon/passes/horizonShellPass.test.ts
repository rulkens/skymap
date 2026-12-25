import { fake } from '../../../../helpers/fake';
/**
 * horizonShellPass — against stub state + ctx and a fake device: `draw` must hand the shader the
 * view's own frustum (its rays must match its `vp`) and the core-resolved fade as its alpha.
 */

import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass, commandsNamed } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createHorizonShellRenderer } from '../../../../../src/layers/cosmicHorizon/horizon/render/horizonShellRenderer';
import { ready } from '../../../../../src/services/gpu/ready';
import type { Mat4 } from 'wgpu-matrix';

import { horizonShellPass } from '../../../../../src/layers/cosmicHorizon/horizon/passes/horizonShellPass';
import { createFramePlannerResultStore } from '../../../../../src/services/engine/frame/createFramePlannerResultStore';
import { COSMO, slabViewOf } from '../../../../../src/services/engine/frame/slabs';
import { makeCosmoSlab } from '../../../../fixtures/makeCosmoSlab';
import { symmetricFrustum } from '../../../../../src/utils/camera/frustum/symmetricFrustum';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { OrbitCamera } from '../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { CosmicHorizonRuntime } from '../../../../../src/layers/cosmicHorizon/@types/CosmicHorizonRuntime';

// ── Stub builders ───────────────────────────────────────────────────────────

function makeCam(): OrbitCamera {
  return {
    target: [0, 0, 0] as unknown as Float32Array,
    distance: 5,
    yaw: 0,
    pitch: 0,
    fovYRad: (60 * Math.PI) / 180,
    aspect: 16 / 9,
    near: 0.001,
    far: 10000,
    position: new Float32Array([0, 0, 5]),
  } as unknown as OrbitCamera;
}

/**
 * Build a FrameView with stub GPU/subsystem handles. The tests
 * only inspect a subset (camera position, vp, canvas size, plus the
 * renderer mock for `draw`); the rest satisfy the type.
 *
 * `slabs` carries a real cosmological row (built from this ctx's own
 * `vp`/`drawCamPos`) so `slabViewOf(ctx, COSMO)` — the same resolution the
 * production encoders perform once per frame — works against these
 * fixtures without a bespoke double.
 */
function makeCtx(): FrameView {
  const cam = makeCam();
  const vp = new Float32Array(16) as unknown as Mat4;
  const renderTargets = { viewOf: vi.fn(() => ({}) as GPUTextureView) } as any;
  const drawCamPos = [0, 0, 5] as Readonly<[number, number, number]>;
  const cosmoSlab: Slab = makeCosmoSlab({ vp: Float64Array.from(vp as unknown as Float32Array) });
  return fake<FrameView>({
    snapshot: {
      isReady: true,
      nowMs: 0,
      simDays: 0,
      focusBlend: 0,
      focus: {
        center: [0, 0, 0] as Readonly<[number, number, number]>,
        apparentRadiusMpc: 1,
        physicalRadiusMpc: 0,
        blend: 0,
      },
      renderTargets,
      renderedTargets: new Set<string>(),
      plans: createFramePlannerResultStore(),
    },
    viewSlot: 0,
    viewKind: 'frame',
    cam,
    vp,
    // NEAR0 duplicates the cosmological row — nothing in this file resolves
    // it, but a real `Slab` at both indices keeps `ctx.slabs` shaped like a
    // live frame without a bespoke near-field double.
    slabs: [cosmoSlab, cosmoSlab],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos,
    frustum: symmetricFrustum(cam.fovYRad, cam.aspect),
    drawPxPerRad: 720 / (2 * Math.tan(cam.fovYRad / 2)),
    // Nothing in this file reads bodyPose — a stub that never resolves a
    // body is a safe default.
    bodyPose: () => null,
  });
}

// The pass reads nothing off state; an empty stub satisfies the signature.
const STATE_STUB = {} as unknown as EngineState;

describe('horizonShellPass.draw', () => {
  it('uploads the handed fade and the view frustum, and records one quad draw', async () => {
    const device = fakeGpuDevice();
    const renderer = createHorizonShellRenderer(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    const shell = ready(device, renderer)!;
    const ctx = makeCtx();
    const { pass, commands } = fakeRenderPass(device);

    horizonShellPass(fake<CosmicHorizonRuntime>({ renderer })).draw({
      pass,
      view: slabViewOf(ctx, COSMO),
      ctx,
      state: STATE_STUB,
      renderers: { shell },
      fade: 0.37,
      sampled: {},
      sampledDepth: null,
    });

    const upload = device.calls.writeBuffer.find((w) => w.buffer === renderer.resources.uniforms)!;
    const f32 = upload.data as Float32Array;
    expect(f32[15]).toBeCloseTo(0.37);
    expect(f32[7]).toBeCloseTo((ctx.frustum.tanRight - ctx.frustum.tanLeft) / 2);
    expect(commandsNamed(commands, 'draw')).toHaveLength(1);
  });
});
