import { fake } from '../../../../helpers/fake';
/**
 * createUpsamplePass tests — the shared factory behind the four HDR upsample
 * ContentPasses (volume, star-aggregate, milky-way, zone-of-avoidance).
 * `enabled`/`name`/`slab` are forwarded verbatim from the row (untested here
 * — trivial passthrough); these tests cover `draw`: the blit, guarded by the
 * row's handle.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample', () => ({
  drawUpsample: vi.fn(),
}));
import { drawUpsample } from '../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample';
import { createUpsamplePass } from '../../../../../src/services/engine/frame/passes/createUpsamplePass';
import type { UpsamplePassRow } from '../../../../../src/@types/engine/frame/UpsamplePassRow';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { UpsampleDef } from '../../../../../src/@types/rendering/UpsampleDef';
import type { UpsampleRenderer } from '../../../../../src/@types/rendering/UpsampleRenderer';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Mat4 } from 'wgpu-matrix';

const FIXTURE_SPECS = [
  {
    id: 'hdr',
    format: 'rgba16float' as const,
    depth: null,
    scale: 1,
    clearValue: { r: 0, g: 0, b: 0, a: 1 },
  },
  {
    id: 'test-target',
    format: 'rgba16float' as const,
    depth: null,
    scale: 3,
    clearValue: { r: 0, g: 0, b: 0, a: 0 },
  },
];

/** Minimal FrameView whose 'test-target' row resolves to `offscreenView`. */
function makeCtx(offscreenView: GPUTextureView = {} as GPUTextureView): FrameView {
  const renderTargets = {
    specs: FIXTURE_SPECS,
    specOf: (id: string) => {
      const spec = FIXTURE_SPECS.find((s) => s.id === id);
      if (!spec) throw new Error(`fixture renderTargets: no spec row for '${id}'`);
      return spec;
    },
    sizeOf: vi.fn(),
    viewOf: (id: string) => (id === 'test-target' ? offscreenView : ({} as GPUTextureView)),
    cubeViewOf: (id: string): GPUTextureView => {
      throw new Error(`fixture renderTargets: no cube view for '${id}'`);
    },
    layerViewOf: (id: string, layer: number): GPUTextureView => {
      throw new Error(`fixture renderTargets: no layer view for '${id}' layer ${layer}`);
    },
    depthViewOf: (id: string): GPUTextureView => {
      throw new Error(`fixture renderTargets: no depth view for '${id}'`);
    },
    farDepthView: (): GPUTextureView => {
      throw new Error('fixture renderTargets: no far-depth placeholder');
    },
    reconcile: vi.fn(),
    setSwapFormat: vi.fn(),
    destroy: vi.fn(),
  };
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
    },
    viewSlot: 0,
    viewKind: 'frame',
    // Nothing in this file reads bodyPose.
    bodyPose: () => null,
    cam: {} as never,
    vp: new Float32Array(16) as unknown as Mat4,
    slabs: [],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, 5] as Readonly<[number, number, number]>,
    drawPxPerRad: 720,
  });
}

const VIEW_STUB = {} as SlabView;
const STATE_STUB = {} as EngineState;

const PASS_STUB = {
  setPipeline: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

function makeRow(overrides: Partial<UpsamplePassRow> = {}): UpsamplePassRow {
  return {
    name: 'test-upsample',
    sourceTargetId: 'test-target',
    handleOf: () => null,
    enabled: () => true,
    ...overrides,
  };
}

describe('createUpsamplePass', () => {
  it("blits the source target's view through the row's handle", () => {
    const offscreenView = {} as GPUTextureView;
    const handle = fake<UpsampleRenderer>({ label: 'upsample' });
    const ready = fake<Ready<UpsampleDef>>({ label: 'ready' });
    const layer = createUpsamplePass(makeRow({ handleOf: () => handle }));

    layer.draw({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx: makeCtx(offscreenView),
      state: STATE_STUB,
      renderers: { upsample: ready },
      sampled: {},
      sampledDepth: null,
    });

    expect(drawUpsample).toHaveBeenCalledExactlyOnceWith(PASS_STUB, ready, offscreenView);
  });
});
