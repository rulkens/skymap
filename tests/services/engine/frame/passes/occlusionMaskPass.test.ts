import { fake } from '../../../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { OcclusionMaskDef } from '../../../../../src/@types/rendering/OcclusionMaskDef';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { SampledDepth } from '../../../../../src/@types/engine/frame/SampledDepth';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import { makeSlab } from '../../../../fixtures/makeSlab';
import { drawOcclusionMask } from '../../../../../src/services/gpu/renderers/occlusionMask/render/draw/drawOcclusionMask';
import { occlusionMaskPass } from '../../../../../src/services/engine/frame/passes/occlusionMaskPass';

const COLOR_VIEW = {} as GPUTextureView;
const FAR_DEPTH_VIEW = {} as GPUTextureView;
const DEPTH_VIEW = {} as GPUTextureView;

// Another view of the frame has already drawn `foreground:0`: the frame-wide set says so
// for every view, which is the case the pass must not take as its own.
const ctx = fake<FrameView>({
  canvasSize: { width: 1280, height: 720 },
  bodyPose: () => null,
  snapshot: {
    renderedTargets: new Set(['hdr', 'foreground:0']),
    renderTargets: { viewOf: () => COLOR_VIEW, farDepthView: () => FAR_DEPTH_VIEW },
  },
});

const VIEW = {} as SlabView;
const sampling = (row: Slab | null): SampledDepth => ({ view: DEPTH_VIEW, row });

// The draw itself has its own suite; here the spy stands in for it.
vi.mock(
  '../../../../../src/services/gpu/renderers/occlusionMask/render/draw/drawOcclusionMask',
  () => ({
    drawOcclusionMask: vi.fn(),
  }),
);

const mask = {} as Ready<OcclusionMaskDef>;

describe('occlusionMaskPass', () => {
  it('stays on but draws nothing for a view that drew no foreground:0, so the clear stands', () => {
    const state = fake<EngineState>({ gpu: { occlusionMaskRenderer: mask } });
    const untouched = sampling(null);
    // On, or `executeFrame` opens no pass and the layer keeps last frame's mask.
    expect(occlusionMaskPass.enabled({ state, ctx, view: VIEW, sampledDepth: untouched })).toBe(
      true,
    );
    occlusionMaskPass.draw({
      pass: {} as GPURenderPassEncoder,
      view: VIEW,
      sampledDepth: untouched,
      ctx,
      state,
      renderers: { mask },
      sampled: {},
    });
    expect(drawOcclusionMask).not.toHaveBeenCalled();
  });

  it('draws the joint of a view whose own foreground row cleared the sampled depth', () => {
    const state = fake<EngineState>({ gpu: { occlusionMaskRenderer: mask } });
    const pass = {} as GPURenderPassEncoder;
    // A world-frame row has no km frame (`sampledDepthKmFrame`), so the joint carries the
    // far placeholder; what matters here is that the draw happens at this view's size.
    occlusionMaskPass.draw({
      pass,
      view: VIEW,
      sampledDepth: sampling(makeSlab()),
      ctx,
      state,
      renderers: { mask },
      sampled: {},
    });
    const calls = vi.mocked(drawOcclusionMask).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe(pass);
    expect(calls[0]![1]).toBe(mask);
    expect(calls[0]![2].colorView).toBe(COLOR_VIEW);
    expect(calls[0]![3]).toEqual([1280, 720]);
  });
});
