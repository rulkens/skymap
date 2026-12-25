import { fake } from '../../../../helpers/fake';
/**
 * labelsWorldPass — enable gate and draw arguments. The ZoA lettering relies on
 * it drawing the full-res slab view, so a regression here silently drops the
 * band's caption.
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../../../src/services/gpu/renderers/labels3d/render/draw/drawLabels3D', () => ({
  drawLabels3D: vi.fn(),
}));

import { drawLabels3D } from '../../../../../src/services/gpu/renderers/labels3d/render/draw/drawLabels3D';
import { labelsWorldPass } from '../../../../../src/services/engine/frame/passes/labelsWorldPass';
import type { Label3DRenderer } from '../../../../../src/services/gpu/renderers/labels3d/@types/Label3DRenderer';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';

const PASS_STUB = {} as GPURenderPassEncoder;
const VIEW_STUB = fake<SlabView>({ vp: new Float32Array(16), viewportPx: [1280, 720] });
const CTX_STUB = fake<FrameView>({ drawPxPerRad: 42 });

function makeState(renderer: Label3DRenderer | null, glyphs = 0): EngineState {
  return fake<EngineState>({
    gpu: { label3DRenderer: renderer },
    subsystems: { label3DGlyphs: { count: glyphs } },
  });
}

describe('labelsWorldPass', () => {
  it('is off while the renderer is not built', () => {
    expect(
      labelsWorldPass.enabled({
        state: makeState(null),
        ctx: CTX_STUB,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('is off when no glyphs were fed this frame', () => {
    const state = makeState(fake<Label3DRenderer>({}), 0);
    expect(
      labelsWorldPass.enabled({ state, ctx: CTX_STUB, view: VIEW_STUB, sampledDepth: null }),
    ).toBe(false);
  });

  it('is on with glyphs, and draws with the slab vp, viewport and pixel scale', () => {
    const renderer = fake<Label3DRenderer>({});
    const state = makeState(renderer, 3);
    expect(
      labelsWorldPass.enabled({ state, ctx: CTX_STUB, view: VIEW_STUB, sampledDepth: null }),
    ).toBe(true);
    labelsWorldPass.draw({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx: CTX_STUB,
      state,
      renderers: {
        label3DRenderer: renderer,
      } as never,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawLabels3D).toHaveBeenCalledWith(
      PASS_STUB,
      renderer,
      3,
      VIEW_STUB.vp,
      VIEW_STUB.viewportPx,
      42,
    );
  });
});
