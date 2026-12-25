import { fake } from '../../../../../helpers/fake';
import { describe, it, expect, vi } from 'vitest';
import { drawProceduralDisks } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/render/draw/drawProceduralDisks';
import type { Mat4 } from 'wgpu-matrix';
import { proceduralDisksPass } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/passes/proceduralDisksPass';
import { makeCosmoSlab } from '../../../../../fixtures/makeCosmoSlab';
import type { FrameView } from '../../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../../src/@types/engine/frame/SlabView';
import type { EngineState } from '../../../../../../src/@types/engine/state/EngineState';
import type { OrbitCamera } from '../../../../../../src/@types/camera/orbitCamera/OrbitCamera';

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

function makeCtx(overrides: Partial<FrameView> = {}): FrameView {
  const cam = makeCam();
  const vp = new Float32Array(16) as unknown as Mat4;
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
      renderTargets: { viewOf: vi.fn(() => ({}) as GPUTextureView) } as any,
      renderedTargets: new Set<string>(),
    },
    viewSlot: 0,
    viewKind: 'frame',
    cam,
    vp,
    slabs: [],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, 5] as Readonly<[number, number, number]>,
    drawPxPerRad: 720 / (2 * Math.tan(cam.fovYRad / 2)),
    // Nothing in this file reads bodyPose — a stub that never resolves a
    // body is a safe default, overridable like every other field.
    bodyPose: () => null,
    ...overrides,
  });
}

/** Minimal SlabView matching the ctx above. `slab` is unused by this layer. */
function makeView(ctx: FrameView): SlabView {
  return {
    slab: makeCosmoSlab(),
    vp: ctx.vp as unknown as Float32Array,
    camPos: [ctx.drawCamPos[0], ctx.drawCamPos[1], ctx.drawCamPos[2]],
    viewportPx: [ctx.canvasSize.width, ctx.canvasSize.height],
    window: { originPx: [0, 0], sizePx: [ctx.canvasSize.width, ctx.canvasSize.height] },
  };
}

vi.mock(
  '../../../../../../src/layers/galaxyCatalog/disks/procedural/render/draw/drawProceduralDisks',
  () => ({ drawProceduralDisks: vi.fn() }),
);

describe('proceduralDisksPass', () => {
  it('enabled() returns false when state.settings.thumbnails.enabled is false', () => {
    const state = fake<EngineState>({ settings: { thumbnails: { enabled: false } } });
    const runtime = { proceduralDisks: { lastOutput: { instances: [{}] } } } as never;
    const ctx = makeCtx();
    expect(
      proceduralDisksPass(runtime).enabled({ state, ctx, view: makeView(ctx), sampledDepth: null }),
    ).toBe(false);
  });

  it('enabled() returns true with a non-empty lastOutput', () => {
    const state = fake<EngineState>({ settings: { thumbnails: { enabled: true } } });
    const runtime = { proceduralDisks: { lastOutput: { instances: [{}] } } } as never;
    const ctx = makeCtx();
    expect(
      proceduralDisksPass(runtime).enabled({ state, ctx, view: makeView(ctx), sampledDepth: null }),
    ).toBe(true);
  });

  it('draw() forwards the planner instances and the focus group to the draw', () => {
    const instances = [{ x: 1 }, { x: 2 }];
    const focusBindGroup = {} as GPUBindGroup;
    const renderer = {};
    const state = {} as unknown as EngineState;
    const runtime = {
      focusBindGroup,
      pickCodes: { pickCodeOf: vi.fn() },
      proceduralDisks: { lastOutput: { instances } },
    } as never;
    const pass = {} as GPURenderPassEncoder;
    const ctx = makeCtx();
    proceduralDisksPass(runtime).draw({
      pass,
      view: makeView(ctx),
      ctx,
      state,
      renderers: {
        disks: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawProceduralDisks).toHaveBeenCalledTimes(1);
    const [, drawn, frame, passed] = vi.mocked(drawProceduralDisks).mock.calls[0]!;
    expect(drawn).toBe(renderer);
    expect(frame.focusBindGroup).toBe(focusBindGroup);
    expect(passed).toBe(instances);
  });
});
