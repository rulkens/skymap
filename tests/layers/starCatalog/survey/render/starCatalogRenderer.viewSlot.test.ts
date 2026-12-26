import { fake } from '../../../../helpers/fake';
/**
 * drawStarCutStream — view-slot isolation.
 *
 * A sky-cubemap capture sweep draws several times per frame (one per face plus the real view),
 * all before the frame's single `submit()`, each with a different camera. Two draws with
 * different `viewSlot` must write their camera block at different offsets of the ring and bind
 * each at its own offset (docs/RENDERER.md landmine #1: a shared block hands every draw the last
 * write).
 */

import { describe, it, expect } from 'vitest';

import { createStarCatalogRenderer } from '../../../../../src/layers/starCatalog/survey/render/starCatalogRenderer';
import { drawStarCutStream } from '../../../../../src/layers/starCatalog/survey/render/draw/drawStarCutStream';
import { uploadStarCatalog } from '../../../../../src/layers/starCatalog/survey/utils/uploadStarCatalog';
import { STAR_CAMERA_STRIDE_BYTES } from '../../../../../src/layers/starCatalog/survey/data/starCameraStrideBytes.constants';
import { NO_CHUNK_REF } from '../../../../../src/data/octree/octreeFormat';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { STAR_FOCUS_AT_REST } from '../../../../fixtures/starFocusAtRest';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { Octree } from '../../../../../src/@types/octree/Octree';
import type { StarCatalogCutDrawArgs } from '../../../../../src/layers/starCatalog/octreeCut/@types/StarCatalogCutDrawArgs';
import type { StarCatalogDef } from '../../../../../src/layers/starCatalog/survey/@types/StarCatalogDef';
import type { StarSurveyLedger } from '../../../../../src/layers/starCatalog/survey/@types/StarSurveyLedger';
import { resourcesFor } from '../../../../../src/services/gpu/resources/resourcesFor';
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';

/** One root row owning both records, no chunks. */
const CATALOG = fake<Octree<StarColumns>>({
  grid: { bits: 4, origin: [0, 0, 0], cellEdge: 1 },
  records: {
    count: 2,
    offset: new Uint16Array(6),
    absMag: new Float32Array(2),
    colourIndex: new Float32Array(2),
  },
  nodes: {
    count: 1,
    morton: Uint32Array.of(0),
    level: Uint8Array.of(1),
    childMask: Uint8Array.of(0),
    firstRecord: Uint32Array.of(0),
    ownCount: Uint32Array.of(2),
    blobCount: Uint32Array.of(0),
    chunkRef: Uint32Array.of(NO_CHUNK_REF),
  },
  chunks: [],
  chunkCount: 0,
  chunkCapacity: 0,
  chunkNodeCap: 0,
});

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
    extinction: null,
  };
}

/** A renderer with one catalog whose cut has run, and labelled stand-ins for the two draw pipelines. */
function setup() {
  const device = fakeGpuDevice();
  const renderer = createStarCatalogRenderer(device, { targetFormat: 'rgba16float' });
  const surveys: StarSurveyLedger = new Map();
  uploadStarCatalog(renderer, surveys, 'gaiaStars', CATALOG, 0);
  surveys.get('gaiaStars')!.live.lastMs = 0;
  const star = fake<Ready<StarCatalogDef>>({
    ...renderer,
    pipelines: {
      kneedPlain: { label: 'kneedPlain' },
      linearPlain: { label: 'linearPlain' },
      kneedExtincted: { label: 'kneedExtincted' },
      linearExtincted: { label: 'linearExtincted' },
    },
  });
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  return { device, star, surveys, pass };
}

describe('drawStarCutStream viewSlot isolation', () => {
  it('writes each slot camera uniform at its own offset of the ring', () => {
    const { device, star, surveys, pass } = setup();

    drawStarCutStream(pass, star, surveys, args(1));
    drawStarCutStream(pass, star, surveys, args(2));

    const cameraWrites = device.calls.writeBuffer.filter((w) =>
      /^starCatalog\.(leaf|aggregate)Camera$/.test((w.buffer as { label?: string }).label ?? ''),
    );
    expect(cameraWrites.map((w) => w.offset)).toEqual([
      STAR_CAMERA_STRIDE_BYTES,
      2 * STAR_CAMERA_STRIDE_BYTES,
    ]);
  });

  it('the leaf and aggregate streams of one view slot write different camera buffers', () => {
    const { device, star, surveys, pass } = setup();

    drawStarCutStream(pass, star, surveys, {
      ...args(0),
      stream: 'aggregate',
      viewportPx: [640, 360],
    });
    drawStarCutStream(pass, star, surveys, args(0));

    const cameraWrites = device.calls.writeBuffer.filter((w) =>
      /^starCatalog\.(leaf|aggregate)Camera$/.test((w.buffer as { label?: string }).label ?? ''),
    );
    expect(cameraWrites).toHaveLength(2);
    expect(cameraWrites[0]!.buffer).not.toBe(cameraWrites[1]!.buffer);
  });

  // Aggregates draw linear for `star-upsample` to knee; a capture face has no upsample.
  it('picks the kneed pipeline for leaves and capture aggregates, linear for real-view aggregates', () => {
    const { device, star, surveys, pass } = setup();
    // A capture face reads the capture cut, which its first draw builds.
    resourcesFor(star.device, star.resources.captureCuts, 'gaiaStars', {
      octree: CATALOG,
      slots: 0,
    });
    surveys.get('gaiaStars')!.capture = { lastMs: 0, skipped: false };

    drawStarCutStream(pass, star, surveys, args(0));
    drawStarCutStream(pass, star, surveys, { ...args(0), stream: 'aggregate' });
    drawStarCutStream(pass, star, surveys, { ...args(0), stream: 'aggregate', capture: true });

    const labels = device.calls.passes[0]!.commands.filter((c) => c.method === 'setPipeline').map(
      (c) => (c.args[0] as { label: string }).label,
    );
    expect(labels).toEqual(['kneedPlain', 'linearPlain', 'kneedPlain']);
  });

  it('with no extinction draws the plain pipeline and binds no extinction group', () => {
    const { device, star, surveys, pass } = setup();

    drawStarCutStream(pass, star, surveys, args(0));

    const commands = device.calls.passes[0]!.commands;
    expect(commands.find((c) => c.method === 'setPipeline')!.args[0]).toMatchObject({
      label: 'kneedPlain',
    });
    expect(commands.filter((c) => c.method === 'setBindGroup').map((c) => c.args[0])).toEqual([
      0, 1, 2,
    ]);
  });

  it('with an extinction row draws the extincted pipeline and binds the row and kRgb at group 3', () => {
    const { device, star, surveys, pass } = setup();
    const extinction = {
      row: {} as GPUTextureView,
      kRgb: [1.1, 1, 0.8] as [number, number, number],
    };

    drawStarCutStream(pass, star, surveys, { ...args(0), extinction });

    const commands = device.calls.passes[0]!.commands;
    expect(commands.find((c) => c.method === 'setPipeline')!.args[0]).toMatchObject({
      label: 'kneedExtincted',
    });
    expect(commands.filter((c) => c.method === 'setBindGroup').map((c) => c.args[0])).toEqual([
      0, 1, 2, 3,
    ]);
    const kRgbWrite = device.calls.writeBuffer.find(
      (w) => (w.buffer as { label?: string }).label === 'starCatalog.extinctionKRgb',
    )!;
    expect(Array.from(kRgbWrite.data as Float32Array)).toEqual(
      Array.from(Float32Array.of(...extinction.kRgb)),
    );
  });
});
