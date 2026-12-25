import { fake } from '../../../../helpers/fake';
import { describe, it, expect, vi } from 'vitest';

vi.mock(
  '../../../../../src/services/gpu/renderers/volumeField/render/draw/drawVolumeFields',
  () => ({
    drawVolumeFields: vi.fn(),
  }),
);
vi.mock('../../../../../src/services/gpu/ready', () => ({ ready: vi.fn() }));
import type { Mat4 } from 'wgpu-matrix';

import { drawVolumeFields } from '../../../../../src/services/gpu/renderers/volumeField/render/draw/drawVolumeFields';
import { ready } from '../../../../../src/services/gpu/ready';
import { cosmicWebDensityPass } from '../../../../../src/layers/cosmicWebDensity/densityCubes/passes/cosmicWebDensityPass';
import { cosmicWebDensityUpsamplePass } from '../../../../../src/layers/cosmicWebDensity/densityCubes/passes/cosmicWebDensityUpsamplePass';
import { cosmicWebDensityAccumulationPlanner } from '../../../../../src/layers/cosmicWebDensity/frame';
import { INITIAL_SETTINGS } from '../../../../../src/state/settings/initialSettings';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { CosmicWebDensityRuntime } from '../../../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime';
import type { VolumeAccumulationPlan } from '../../../../../src/@types/rendering/VolumeAccumulationPlan';

const draw = vi.mocked(drawVolumeFields);
const LOADED = fake<NonNullable<ReturnType<CosmicWebDensityRuntime['slots']['mcpm']['current']>>>({
  texture: {},
  gain: 1,
  nativeBox: { offset: [0, 0, 0], scale: [1, 1, 1] },
});
const RUNTIME = fake<CosmicWebDensityRuntime>({
  renderer: { resources: {} },
  levels: {},
  jitterMaskSlot: { state: () => ({ kind: 'ready' }) },
  slots: {
    mcpm: { current: () => LOADED, committed: () => ({ kind: 'ready', loadedAtMs: 0 }) },
    'mcpm-2mrs': { current: () => null, committed: () => null },
    'mcpm-workbench': { current: () => null, committed: () => null },
  },
  regionTextures: new Map(),
});
const PLANNER = cosmicWebDensityAccumulationPlanner(RUNTIME);

const INPUTS = { jitterIndex: 77, steps: 128, weight: 0.25 };
const ctxPlanning = (planned: Pick<VolumeAccumulationPlan, 'draw'>) =>
  fake<FrameView>(({
    snapshot: {
      isReady: true,
      nowMs: 0,
      focusBlend: 0,
      focusPickId: null,
      plans: {
        get: (planner: { name: string }) => {
          expect(planner.name).toBe(PLANNER.name);
          return { ...planned, inputs: INPUTS };
        },
      },
      renderTargets: { sizeOf: () => ({ width: 100, height: 50 }) },
    },
    vp: new Float32Array(16) as unknown as Mat4,
    slabs: [],
    canvasSize: { width: 300, height: 150 },
    drawPxPerRad: 1,
    drawCamPos: [0, 0, 1],
  }));

const STATE = fake<PassState>({ settings: INITIAL_SETTINGS, frameIndex: 0, tier: 'medium' });
const FADE = { mcpm: 1, 'mcpm-2mrs': 0, 'mcpm-workbench': 0 };
const VIEW = fake<SlabView>({ vp: new Float32Array(16), camPos: [0, 0, 0] });

describe('cosmicWebDensityPass', () => {
  const march = cosmicWebDensityPass(RUNTIME, PLANNER);
  const upsample = cosmicWebDensityUpsamplePass(RUNTIME);

  it('at the cap the march stops and the upsample keeps compositing', () => {
    // A march gate shared with the upsample made a converged volume vanish at rest: the retained
    // target holds the mean, so only the march may stop.
    const ctx = ctxPlanning({ draw: false });
    expect(march.enabled({ state: STATE, ctx, view: VIEW, fade: FADE, sampledDepth: null })).toBe(
      false,
    );
    expect(
      upsample.enabled({ state: STATE, ctx, view: VIEW, fade: FADE, sampledDepth: null }),
    ).toBe(true);
  });

  it("below the cap both draw, and the march hands the renderer the plan's inputs", () => {
    const ctx = ctxPlanning({ draw: true });
    expect(march.enabled({ state: STATE, ctx, view: VIEW, fade: FADE, sampledDepth: null })).toBe(
      true,
    );
    expect(
      upsample.enabled({ state: STATE, ctx, view: VIEW, fade: FADE, sampledDepth: null }),
    ).toBe(true);

    march.draw({
      pass: {} as GPURenderPassEncoder,
      view: VIEW,
      ctx,
      state: STATE,
      renderers: { field: RUNTIME.renderer } as never,
      fade: FADE,
      sampled: {},
      sampledDepth: null,
    });
    expect(draw).toHaveBeenCalledOnce();
    expect(draw.mock.calls[0]![3].inputs).toEqual(INPUTS);
  });
});

describe('cosmicWebDensityAccumulationPlanner, compiling pipelines', () => {
  const planWith = (pending: boolean, showLevels: boolean, fieldPending = false) => {
    const items = Object.fromEntries(
      Object.entries(INITIAL_SETTINGS.cosmicWebDensity.items).map(([id, s]) => [
        id,
        { ...s, enabled: true, intensity: 1, showLevels },
      ]),
    );
    const state = fake<PassState>({
      tier: STATE.tier,
      frameIndex: STATE.frameIndex,
      settings: {
        ...INITIAL_SETTINGS,
        cosmicWebDensity: { ...INITIAL_SETTINGS.cosmicWebDensity, items },
      },
    });
    const slots = Object.fromEntries(
      Object.keys(items).map((id) => [
        id,
        { current: () => (id === 'mcpm' ? LOADED : null), committed: () => null },
      ]),
    );
    const renderer = { device: {}, resources: {} };
    const levelsReady = vi.mocked(ready);
    levelsReady.mockReset();
    levelsReady.mockImplementation(((_device: unknown, r: unknown) =>
      (r === renderer ? fieldPending : pending) ? null : {}) as never);
    const runtime = fake<CosmicWebDensityRuntime>({
      renderer,
      levels: {},
      jitterMaskSlot: { state: () => ({ kind: 'ready' }) },
      slots,
      regionTextures: new Map(),
    });
    const planner = cosmicWebDensityAccumulationPlanner(runtime);
    const ctx = fake<FrameView>({
      stillFrames: 0,
      snapshot: {
        nowMs: 0,
        focusBlend: 0,
        focusPickId: null,
        plans: { get: () => ({ draws: {} }) },
      },
    });
    const result = planner.plan(ctx, state, undefined, FADE);
    return { result, levelsReady };
  };

  it('the landing of the twins changes the key', () => {
    // Skipped marches counted toward the sample cap, so a build landing after it drew nothing.
    const pending = planWith(true, true);
    const landed = planWith(false, true);
    expect(landed.result.value.inputsKey).not.toBe(pending.result.value.inputsKey);
  });

  it('never starts the build when no field shows levels', () => {
    const off = planWith(true, false);
    expect(off.levelsReady).not.toHaveBeenCalledWith(expect.anything(), {});
  });

  it('the landing of the field renderer changes the key', () => {
    // Marches skipped while the field compiles counted toward the cap and the mean restarted
    // from nothing: the first drawn frame would blend at weight 1/n over a target nothing wrote.
    const pending = planWith(false, false, true);
    const landed = planWith(false, false, false);
    expect(landed.result.value.inputsKey).not.toBe(pending.result.value.inputsKey);
  });
});
