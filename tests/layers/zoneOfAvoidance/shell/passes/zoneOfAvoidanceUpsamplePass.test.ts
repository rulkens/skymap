import { fake } from '../../../../helpers/fake';
/**
 * zoneOfAvoidanceUpsamplePass tests — the consumer half of the reduced-res
 * band: the hdr-target layer that composites the reduced-res `zoa` offscreen
 * into HDR (`runtime.upsample`).
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample', () => ({
  drawUpsample: vi.fn(),
}));
import { drawUpsample } from '../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { UpsampleDef } from '../../../../../src/@types/rendering/UpsampleDef';
import type { Mat4 } from 'wgpu-matrix';

import { zoneOfAvoidanceUpsamplePass } from '../../../../../src/layers/zoneOfAvoidance/shell/passes/zoneOfAvoidanceUpsamplePass';
import { COSMO, slabViewOf } from '../../../../../src/services/engine/frame/slabs';
import { MILKY_WAY_RADIUS_MPC } from '../../../../../src/data/milkyWay/milkyWayRadiusMpc';
import { makeCosmoSlab } from '../../../../fixtures/makeCosmoSlab';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { ZoneOfAvoidanceRuntime } from '../../../../../src/layers/zoneOfAvoidance/@types/ZoneOfAvoidanceRuntime';

const PASS_STUB = {
  setPipeline: vi.fn(),
  setVertexBuffer: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

const INSIDE_CAM_DIST = MILKY_WAY_RADIUS_MPC * 10;

const ZOA_VIEW = { __id: 'zoa-view' } as unknown as GPUTextureView;

function makeCtx(): FrameView {
  const vp = new Float32Array(16) as unknown as Mat4;
  const cosmoSlab: Slab = makeCosmoSlab({ vp: Float64Array.from(vp as unknown as Float32Array) });
  return fake<FrameView>({
    snapshot: {
      isReady: true,
      nowMs: 0,
      focusBlend: 0,
      renderTargets: {
        viewOf: (id: string) => (id === 'zoa' ? ZOA_VIEW : ({} as GPUTextureView)),
      } as never,
    },
    vp,
    slabs: [cosmoSlab, cosmoSlab],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, INSIDE_CAM_DIST] as Readonly<[number, number, number]>,
  });
}

function makeRuntime(): ZoneOfAvoidanceRuntime {
  return fake<ZoneOfAvoidanceRuntime>({ upsample: { label: 'upsample' } });
}

describe('zoneOfAvoidanceUpsamplePass.draw', () => {
  it('composites the zoa offscreen into HDR', () => {
    const upsample = fake<Ready<UpsampleDef>>({ label: 'ready-upsample' });
    const pass = zoneOfAvoidanceUpsamplePass(makeRuntime());
    const ctx = makeCtx();
    const view = slabViewOf(ctx, COSMO);
    pass.draw({
      pass: PASS_STUB,
      view,
      ctx,
      state: {} as EngineState,
      renderers: { upsample },
      fade: 1,
      sampled: {},
      sampledDepth: null,
    });

    expect(drawUpsample).toHaveBeenCalledExactlyOnceWith(PASS_STUB, upsample, ZOA_VIEW);
  });
});
