import { fake } from '../../../../helpers/fake';
/**
 * zoneOfAvoidancePass — the reduced-res producer half of the band (the upsample
 * layer is the consumer). The executor owns the pass and the additive-identity
 * clear, so what is pinned here is what reaches the uniform block: the handed fade composed
 * with the focus recession, and the pick's window rect.
 */

import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createZoneOfAvoidanceRenderer } from '../../../../../src/layers/zoneOfAvoidance/shell/render/zoneOfAvoidanceRenderer';
import { ready } from '../../../../../src/services/gpu/ready';

import { zoneOfAvoidancePass } from '../../../../../src/layers/zoneOfAvoidance/shell/passes/zoneOfAvoidancePass';
import { MILKY_WAY_RADIUS_MPC } from '../../../../../src/data/milkyWay/milkyWayRadiusMpc';
import { symmetricFrustum } from '../../../../../src/utils/camera/frustum/symmetricFrustum';
import { STRONG_RECESSION } from '../../../../../src/data/strongRecession';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { ZoneOfAvoidanceRuntime } from '../../../../../src/layers/zoneOfAvoidance/@types/ZoneOfAvoidanceRuntime';

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

/** The pass over a real renderer on the fake device; `lastWords` reads the newest uniform write. */
async function build() {
  const device = fakeGpuDevice();
  const renderer = createZoneOfAvoidanceRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  const band = ready(device, renderer)!;
  const pass = zoneOfAvoidancePass(fake<ZoneOfAvoidanceRuntime>({ renderer, pickCode: 37 }));
  const lastWords = () => Float32Array.from(device.calls.writeBuffer.at(-1)!.data as Float32Array);
  return { pass, band, lastWords };
}

const INSIDE_CAM_DIST = MILKY_WAY_RADIUS_MPC * 10;

// `focusBlend` > 0 is a receding focus fading in or held (a structure or a stream).
function makeCtx(focusBlend = 0): FrameView {
  return fake<FrameView>({
    snapshot: { focusBlend, focusPickId: null },
    cam: { position: [0, 0, INSIDE_CAM_DIST] } as never,
    frustum: symmetricFrustum(1, 1280 / 720),
    canvasSize: { width: 1280, height: 720 },
  });
}

function liveState(): EngineState {
  return fake<EngineState>({
    settings: { zoneOfAvoidance: { color: [1, 1, 1], intensity: 1, edgeSharpness: 1 } },
  });
}

describe('zoneOfAvoidancePass.draw', () => {
  it('writes the handed fade as the band alpha', async () => {
    const { pass, band, lastWords } = await build();
    pass.draw({
      pass: PASS_STUB,
      view: {} as never,
      ctx: makeCtx(),
      state: liveState(),
      renderers: { band },
      fade: 0.5,
      sampled: {},
      sampledDepth: null,
    });
    expect(lastWords()[24]).toBeCloseTo(0.5, 6);
  });

  it('recedes under a focus like the other guides', async () => {
    const { pass, band, lastWords } = await build();
    pass.draw({
      pass: PASS_STUB,
      view: {} as never,
      ctx: makeCtx(1),
      state: liveState(),
      renderers: { band },
      fade: 0.5,
      sampled: {},
      sampledDepth: null,
    });
    expect(lastWords()[24]).toBeCloseTo(0.5 * STRONG_RECESSION, 6);
  });
});

describe('zoneOfAvoidancePass.pickEnabled', () => {
  it('takes no pick while a focus fades in or is held, and takes it at rest', async () => {
    const { pass } = await build();
    expect(
      pass.pickEnabled!({
        state: liveState(),
        ctx: makeCtx(0),
        view: {} as never,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(true);
    expect(
      pass.pickEnabled!({
        state: liveState(),
        ctx: makeCtx(0.05),
        view: {} as never,
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('zoneOfAvoidancePass.drawPick', () => {
  it('stamps the view window as canvas NDC, with the handed fade unrecessed', async () => {
    const { pass, band, lastWords } = await build();
    const window = { originPx: [0, 0], sizePx: [1, 1] };
    pass.drawPick!({
      pass: PASS_STUB,
      view: { window } as never,
      ctx: makeCtx(),
      state: liveState(),
      renderers: { band },
      fade: 0.5,
    });
    const words = lastWords();
    expect(words[24]).toBeCloseTo(0.5, 6);
    expect(words[30]).toBeCloseTo(1 / 1280, 6); // half the one-pixel window, in NDC
  });
});
