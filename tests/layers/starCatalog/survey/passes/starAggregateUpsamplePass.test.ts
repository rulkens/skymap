import { fake } from '../../../../helpers/fake';
/**
 * starAggregateUpsamplePass — the HDR composite that reads the half-res
 * `star-aggregates` offscreen and adds the knee'd result into HDR. Pins that
 * `draw` calls `starAggregateUpsample.draw` with the HDR pass + the
 * 'star-aggregates' offscreen view; the shared gate is `starSourcesInBand`'s
 * coverage (`starSourcesInBand.test.ts`).
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample', () => ({
  drawUpsample: vi.fn(),
}));
import { drawUpsample } from '../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { UpsampleDef } from '../../../../../src/@types/rendering/UpsampleDef';

import { starAggregateUpsamplePass } from '../../../../../src/layers/starCatalog/survey/passes/starAggregateUpsamplePass';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { StarCatalogRuntime } from '../../../../../src/layers/starCatalog/@types/StarCatalogRuntime';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { UpsampleRenderer } from '../../../../../src/@types/rendering/UpsampleRenderer';
import type { Octree } from '../../../../../src/@types/octree/Octree';
import { starOctreeFromSkst } from '../../../../../src/layers/starCatalog/survey/utils/starOctreeFromSkst';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';

// The star entry's handed value with every catalog fully faded in.
const ALL_ON = { famousStar: 1, gaiaStars: 1, sStar: 1, sun: 1 } as const;

const PC_TO_MPC = SCALE_UNITS.PC_TO_MPC;

const VIEW_STUB = {} as SlabView;
const PASS_STUB = {
  setPipeline: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

/** ctx whose 'star-aggregates' offscreen view is a captured sentinel. */
function makeCtx(offscreenView: GPUTextureView, camPos: Readonly<Vec3>): FrameView {
  return fake<FrameView>({
    snapshot: {
      nowMs: 0,
      renderTargets: {
        viewOf: (id: string) => (id === 'star-aggregates' ? offscreenView : ({} as GPUTextureView)),
      },
    },
    drawCamPos: camPos,
  });
}

function makeCatalog(): Octree<StarColumns> {
  return starOctreeFromSkst({
    starCount: 1,
    nodeCount: 1,
    mortonBitsPerAxis: 9,
    cellEdgePc: 78,
    gridOrigin: [0, 0, 0],
    nodes: [{ mortonIndex: 0, level: 0, childMask: 0, firstRecord: 0, recordCount: 1 }],
    records: new Uint8Array(6),
  });
}

function makeRuntime(upsample: UpsampleRenderer): StarCatalogRuntime {
  const surveys = new Map([['gaiaStars', { octree: makeCatalog() }]]);
  return fake<StarCatalogRuntime>({ surveys, aggregateUpsample: upsample });
}

// The pass reads no engine state: its enable rides the handed value.
const PASS_STATE = fake<PassState>({});

const inBand: Vec3 = [0, 0, 1_000 * PC_TO_MPC];

describe('starAggregateUpsamplePass', () => {
  it('draws the upsample with the HDR pass and the offscreen view', () => {
    const offscreenView = {} as GPUTextureView;
    const upsample = fake<Ready<UpsampleDef>>({ label: 'ready-upsample' });
    const runtime = makeRuntime(fake<UpsampleRenderer>({ label: 'upsample' }));
    const pass = starAggregateUpsamplePass(runtime);
    pass.draw!({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx: makeCtx(offscreenView, inBand),
      state: PASS_STATE,
      renderers: { upsample },
      fade: ALL_ON,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawUpsample).toHaveBeenCalledExactlyOnceWith(PASS_STUB, upsample, offscreenView);
  });
});
