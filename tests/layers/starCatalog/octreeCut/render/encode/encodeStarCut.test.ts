import { fake } from '../../../../../helpers/fake';
/**
 * The star cut's per-frame uniforms on the fake device: the fade step each encode writes, the
 * skipped re-cut, and the once-per-frame capture cut.
 */
import { describe, it, expect } from 'vitest';

import { descriptorOf, fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { createStarCatalogRenderer } from '../../../../../../src/layers/starCatalog/survey/render/starCatalogRenderer';
import { FADE_STEP_FLOAT_INDEX } from '../../../../../../src/services/gpu/octree/octreeCutLayout';
import {
  NODE_FADE_MAX_DT_MS,
  NODE_FADE_MS,
} from '../../../../../../src/data/octree/octreeNodeFade';
import { starOctreeFromSkst } from '../../../../../../src/layers/starCatalog/survey/utils/starOctreeFromSkst';
import { uploadStarCatalog } from '../../../../../../src/layers/starCatalog/survey/utils/uploadStarCatalog';
import { encodeStarCut } from '../../../../../../src/layers/starCatalog/octreeCut/render/encode/encodeStarCut';
import { submitStarCaptureCut } from '../../../../../../src/layers/starCatalog/octreeCut/utils/submitStarCaptureCut';
import type { StarCutInputs } from '../../../../../../src/layers/starCatalog/octreeCut/@types/StarCutInputs';
import type { StarSurveyLedger } from '../../../../../../src/layers/starCatalog/survey/@types/StarSurveyLedger';
import type { StarCatalogDef } from '../../../../../../src/layers/starCatalog/survey/@types/StarCatalogDef';
import type { Ready } from '../../../../../../src/@types/rendering/Ready';

const CATALOG = starOctreeFromSkst({
  starCount: 1,
  nodeCount: 1,
  mortonBitsPerAxis: 9,
  cellEdgePc: 1,
  gridOrigin: [0, 0, 0],
  nodes: [{ mortonIndex: 0, level: 0, childMask: 0, firstRecord: 0, recordCount: 1 }],
  records: new Uint8Array(6),
});

function frame(nowMs: number): StarCutInputs {
  return {
    cut: {
      originMpc: [0, 0, 0],
      planes: new Float32Array(0),
      refineThreshold: 0.05,
      worldSpread: 1,
      leafMarginRad: 0,
      sources: [{ source: 'gaiaStars', opacity: 1, drawBudget: 10 }],
    },
    nowMs,
    sizePx: 2.5,
    brightness: 1,
    glowOverlap: 1,
    aggregateIntensityCap: 0.06,
  };
}

function setup() {
  const device = fakeGpuDevice();
  // The uniform scratch is reused, so the fade step is read at write time.
  const fadeSteps: number[] = [];
  const writeBuffer = device.queue.writeBuffer.bind(device.queue);
  device.queue.writeBuffer = (buf, offset, data, ...rest) => {
    if (descriptorOf<GPUBufferDescriptor>(buf).label?.endsWith('].uniforms')) {
      fadeSteps.push(new Float32Array(data as ArrayBuffer)[FADE_STEP_FLOAT_INDEX]!);
    }
    writeBuffer(buf, offset, data, ...rest);
  };
  const renderer = createStarCatalogRenderer(device, { targetFormat: 'rgba16float' });
  const surveys: StarSurveyLedger = new Map();
  uploadStarCatalog(renderer, surveys, 'gaiaStars', CATALOG, 0);
  // The kernels never run on the fake device, so stand-in pipelines are enough to record a dispatch.
  const star = fake<Ready<StarCatalogDef>>({
    ...renderer,
    pipelines: { histogram: {}, pickThreshold: {}, emit: {} },
  });
  const encoder = device.createCommandEncoder();
  const encode = (nowMs: number, recut = true) =>
    encodeStarCut(encoder, star, surveys, frame(nowMs), recut, () => ({}));
  const dispatches = () =>
    device.calls.passes.flatMap((p) => p.commands).filter((c) => c.method === 'dispatchWorkgroups')
      .length;
  return { star, surveys, device, encode, dispatches, fadeSteps };
}

describe('encodeStarCut fade step', () => {
  it('snaps on the first encode, then steps by dt, clamped across an idle gap', () => {
    const { encode, fadeSteps } = setup();
    encode(1000);
    encode(1020);
    encode(1020 + 60_000);
    encode(500); // clock went backwards
    expect(fadeSteps[0]).toBe(1);
    expect(fadeSteps[1]).toBeCloseTo(20 / NODE_FADE_MS, 6);
    expect(fadeSteps[2]).toBeCloseTo(NODE_FADE_MAX_DT_MS / NODE_FADE_MS, 6);
    expect(fadeSteps[3]).toBe(1);
  });
});

describe('encodeStarCut skipped re-cut', () => {
  it('writes the eye with no dispatch, and the next cut steps its fades by the whole gap', () => {
    const { encode, dispatches, fadeSteps } = setup();
    encode(1000);
    const perCut = dispatches();
    expect(perCut).toBeGreaterThan(0);
    encode(1030, false);
    expect(dispatches()).toBe(perCut);
    encode(1060);
    expect(dispatches()).toBe(2 * perCut);
    // Uniforms go out every frame. 60 ms is past one frame's NODE_FADE_MAX_DT_MS but is two frames.
    expect(fadeSteps).toHaveLength(3);
    expect(fadeSteps[2]).toBeCloseTo(60 / NODE_FADE_MS, 6);
  });
});

describe('submitStarCaptureCut', () => {
  it('is submitted once per frame however many faces ask, with no fade', () => {
    const { star, surveys, device, fadeSteps } = setup();
    const cutFrame = { inputs: frame(0), recut: true, captured: false };
    for (let face = 0; face < 6; face++) submitStarCaptureCut(star, surveys, cutFrame);
    expect(device.calls.submits).toHaveLength(1);
    expect(fadeSteps).toEqual([1]);

    submitStarCaptureCut(star, surveys, { inputs: frame(16), recut: true, captured: false });
    expect(device.calls.submits).toHaveLength(2);
  });
});
