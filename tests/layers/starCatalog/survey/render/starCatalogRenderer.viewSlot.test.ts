/**
 * starCatalogRenderer — view-slot isolation.
 *
 * A sky-cubemap capture sweep calls `drawCut()` several times per frame — one
 * per face plus the real view — all before the frame's single `submit()`, each
 * with a different camera. Two calls with different `viewSlot` must land their
 * camera uniform in DIFFERENT GPU buffers (docs/RENDERER.md landmine #1: a
 * shared buffer hands every draw the last write).
 */

import { describe, it, expect, vi } from 'vitest';

import { createStarCatalogRenderer } from '../../../../../src/layers/starCatalog/survey/render/starCatalogRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { STAR_FOCUS_AT_REST } from '../../../../fixtures/starFocusAtRest';
import type { Octree } from '../../../../../src/@types/octree/Octree';
import type { StarCatalogCutDrawArgs } from '../../../../../src/layers/starCatalog/octreeCut/@types/StarCatalogCutDrawArgs';
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';
import { landSpecs } from '../../../../helpers/gpu/landSpecs';
import {
  STAR_CUT_EMIT_PIPELINE,
  STAR_CUT_HISTOGRAM_PIPELINE,
  STAR_CUT_PICK_THRESHOLD_PIPELINE,
} from '../../../../../src/services/gpu/octree/octreeCutGpuPipelines';

const CUT_SPECS = [
  STAR_CUT_HISTOGRAM_PIPELINE,
  STAR_CUT_PICK_THRESHOLD_PIPELINE,
  STAR_CUT_EMIT_PIPELINE,
];

// The cut's own GPU resources are not under test; stub it to always have a list.
// Its draw list carries a real bind group, so the fake pass checks it against the pipeline layout.
vi.mock('../../../../../src/services/gpu/octree/octreeCutGpu', async () => {
  const { bindGroupLayout } =
    await import('../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout');
  const { OCTREE_CUT_DRAW_LAYOUT } =
    await import('../../../../../src/services/gpu/octree/octreeCutGpuPipelines');
  return {
    createOctreeCutGpu: (device: GPUDevice) => ({
      upload: vi.fn(),
      drawOf: () => ({
        bindGroup: device.createBindGroup({
          layout: bindGroupLayout(device, OCTREE_CUT_DRAW_LAYOUT),
          entries: [],
        }),
        indirect: device.createBuffer({ size: 16, usage: GPUBufferUsage.INDIRECT }),
        indirectOffset: 0,
      }),
      submitCapture: vi.fn(),
      encode: vi.fn(),
      pipelineSpecs: [],
      destroy: vi.fn(),
    }),
  };
});

const CATALOG = {
  records: {
    count: 2,
    offset: new Uint16Array(6),
    absMag: new Float32Array(2),
    colourIndex: new Float32Array(2),
  },
  chunks: [],
  chunkCount: 0,
  chunkCapacity: 0,
} as unknown as Octree<StarColumns>;

function args(viewSlot: number): StarCatalogCutDrawArgs {
  return {
    source: 'gaiaStars',
    focus: STAR_FOCUS_AT_REST,
    stream: 'leaf',
    capture: false,
    vp: new Float32Array(16),
    viewportPx: [1280, 720],
    pxPerRad: 623.5,
    sizePx: 2.5,
    brightness: 1,
    glowOverlap: 1,
    aggregateIntensityCap: 0.06,
    viewSlot,
  };
}

describe('starCatalogRenderer viewSlot isolation', () => {
  it('writes each slot camera uniform into a different physical buffer', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarCatalogRenderer(device, 'rgba16float');
    await landSpecs(device, [
      ...renderer.leaf.pipelineSpecs,
      ...renderer.aggregate.pipelineSpecs,
      ...CUT_SPECS,
    ]);
    renderer.upload('gaiaStars', CATALOG, 0);
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);

    renderer.drawCut(pass, args(1));
    renderer.drawCut(pass, args(2));

    const cameraWrites = device.calls.writeBuffer.filter((w) =>
      (w.buffer as { label?: string }).label?.startsWith('star-catalog-camera-uniform-'),
    );
    expect(cameraWrites).toHaveLength(2);
    expect(cameraWrites[0]!.buffer).not.toBe(cameraWrites[1]!.buffer);
  });

  it('the leaf and aggregate streams of one view slot write different camera buffers', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarCatalogRenderer(device, 'rgba16float');
    await landSpecs(device, [
      ...renderer.leaf.pipelineSpecs,
      ...renderer.aggregate.pipelineSpecs,
      ...CUT_SPECS,
    ]);
    renderer.upload('gaiaStars', CATALOG, 0);
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);

    renderer.drawCut(pass, { ...args(0), stream: 'aggregate', viewportPx: [640, 360] });
    renderer.drawCut(pass, args(0));

    const cameraWrites = device.calls.writeBuffer.filter((w) =>
      (w.buffer as { label?: string }).label?.startsWith('star-catalog-camera-uniform-'),
    );
    expect(cameraWrites).toHaveLength(2);
    expect(cameraWrites[0]!.buffer).not.toBe(cameraWrites[1]!.buffer);
  });

  // Aggregates draw linear for `star-upsample` to knee; a capture face has no upsample.
  it('picks the kneed pipeline for leaves and capture aggregates, linear for real-view aggregates', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarCatalogRenderer(device, 'rgba16float');
    await landSpecs(device, [
      ...renderer.leaf.pipelineSpecs,
      ...renderer.aggregate.pipelineSpecs,
      ...CUT_SPECS,
    ]);
    renderer.upload('gaiaStars', CATALOG, 0);
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);

    renderer.drawCut(pass, args(0));
    renderer.drawCut(pass, { ...args(0), stream: 'aggregate' });
    renderer.drawCut(pass, { ...args(0), stream: 'aggregate', capture: true });

    const labels = device.calls.passes[0]!.commands.filter((c) => c.method === 'setPipeline').map(
      (c) => (c.args[0] as { label: string }).label,
    );
    expect(labels).toEqual([
      'star-catalog-kneed-pipeline',
      'star-catalog-linear-pipeline',
      'star-catalog-kneed-pipeline',
    ]);
  });
});
