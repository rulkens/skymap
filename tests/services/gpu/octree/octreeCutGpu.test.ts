/**
 * `createOctreeCutGpu` on the fake device: the fade step each encode writes, the
 * once-per-frame capture cut, and the lifecycle of a source's state.
 */
import { describe, it, expect } from 'vitest';

import { descriptorOf, fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { createOctreeCutGpu } from '../../../../src/services/gpu/octree/octreeCutGpu';
import { FADE_STEP_FLOAT_INDEX } from '../../../../src/services/gpu/octree/octreeCutLayout';
import { NODE_FADE_MAX_DT_MS, NODE_FADE_MS } from '../../../../src/data/octree/octreeNodeFade';
import { starOctreeFromSkst } from '../../../../src/layers/starCatalog/survey/utils/starOctreeFromSkst';
import type { StarCutInputs } from '../../../../src/layers/starCatalog/octreeCut/@types/StarCutInputs';
import { landSpecs } from '../../../helpers/gpu/landSpecs';

const CATALOG = starOctreeFromSkst({
  starCount: 1,
  nodeCount: 1,
  mortonBitsPerAxis: 9,
  cellEdgePc: 1,
  gridOrigin: [0, 0, 0],
  nodes: [{ mortonIndex: 0, level: 0, childMask: 0, firstRecord: 0, recordCount: 1 }],
  records: new Uint8Array(6),
});
const EMPTY = starOctreeFromSkst({
  starCount: 0,
  nodeCount: 0,
  mortonBitsPerAxis: 9,
  cellEdgePc: 1,
  gridOrigin: [0, 0, 0],
  nodes: [],
  records: new Uint8Array(0),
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

async function setup() {
  const device = fakeGpuDevice();
  // The uniform scratch is reused, so the fade step is read at write time.
  const fadeSteps: number[] = [];
  const writeBuffer = device.queue.writeBuffer.bind(device.queue);
  device.queue.writeBuffer = (buf, offset, data, ...rest) => {
    if (descriptorOf<GPUBufferDescriptor>(buf).label?.startsWith('star-cut-uniforms-')) {
      fadeSteps.push(new Float32Array(data as ArrayBuffer)[FADE_STEP_FLOAT_INDEX]!);
    }
    writeBuffer(buf, offset, data, ...rest);
  };
  const encoder = device.createCommandEncoder();
  const gpu = await createOctreeCutGpu(device);
  await landSpecs(device, gpu.pipelineSpecs);
  gpu.upload('gaiaStars', CATALOG, 0);
  const encode = (nowMs: number, recut = true) =>
    gpu.encode(encoder, frame(nowMs), recut, () => ({}));
  const dispatches = () =>
    device.calls.passes.flatMap((p) => p.commands).filter((c) => c.method === 'dispatchWorkgroups')
      .length;
  return { gpu, device, encode, dispatches, fadeSteps };
}

describe('octreeCutGpu fade step', () => {
  it('snaps on the first encode, then steps by dt, clamped across an idle gap', async () => {
    const { encode, fadeSteps } = await setup();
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

describe('octreeCutGpu skipped re-cut', () => {
  it('writes the eye with no dispatch, and the next cut steps its fades by the whole gap', async () => {
    const { encode, dispatches, fadeSteps } = await setup();
    encode(1000);
    const perCut = dispatches();
    encode(1030, false);
    expect(dispatches()).toBe(perCut);
    encode(1060);
    expect(dispatches()).toBe(2 * perCut);
    // Uniforms go out every frame. 60 ms is past one frame's NODE_FADE_MAX_DT_MS but is two frames.
    expect(fadeSteps).toHaveLength(3);
    expect(fadeSteps[2]).toBeCloseTo(60 / NODE_FADE_MS, 6);
  });
});

describe('octreeCutGpu capture cut', () => {
  it('is submitted once per frame however many faces ask, with no fade', async () => {
    const { gpu, device, fadeSteps } = await setup();
    const inputs = frame(0);
    for (let face = 0; face < 6; face++) gpu.submitCapture(inputs);
    expect(device.calls.submits).toHaveLength(1);
    expect(fadeSteps).toEqual([1]);

    gpu.submitCapture(frame(16));
    expect(device.calls.submits).toHaveLength(2);
  });
});

describe('octreeCutGpu lifecycle', () => {
  it('has no draw before the first encode, and an empty catalog releases the state', async () => {
    const { gpu, encode, device } = await setup();
    expect(gpu.drawOf('gaiaStars', 'leaf', false)).toBeNull();
    encode(0);
    expect(gpu.drawOf('gaiaStars', 'leaf', false)).not.toBeNull();

    gpu.upload('gaiaStars', EMPTY, 0);
    expect(gpu.drawOf('gaiaStars', 'leaf', false)).toBeNull();
    const passesBefore = device.calls.passes.length;
    encode(16);
    expect(device.calls.passes).toHaveLength(passesBefore);
  });
});
