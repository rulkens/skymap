import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { createFlowFieldRenderer } from '../../../../../src/layers/flow/streamlines/render/flowFieldRenderer';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import type { FlowSettings } from '../../../../../src/layers/flow/@types/FlowSettings';
import { HEAD_SPEED_SCALE } from '../../../../../src/layers/flow/streamlines/data/flowFieldConstants';
import { landSpecs } from '../../../../helpers/gpu/landSpecs';

/**
 * A mock decoded velocity cube — a 4-channel `ScalarCube` with `velocityStats`
 * (the shape `flowFieldMetaFromCube` requires). `upload` uploads it via the
 * real `flowFieldFromCube` against the mock device, so this also exercises the
 * meta derivation + model-matrix build.
 */
function mockCube(): ScalarCube {
  return {
    dims: [4, 4, 4],
    channels: 4,
    voxels: new Uint16Array(4 * 4 * 4 * 4),
    frameKind: 'equatorial-cartesian',
    origin: [-100, -100, -100],
    voxelSize: 50,
    rotation: [0, 0, 0, 1],
    valueMin: 0,
    valueMax: 1,
    velocityStats: { speedKmsMax: 1, speedKmsP99: 1, deltaP99: 1 },
  } as unknown as ScalarCube;
}

describe('createFlowFieldRenderer', () => {
  it('encodeCompute packs dt and headStep from real elapsed time, not a fixed per-frame step', async () => {
    // Pins the whole point of this change: dt/headStep must track wall-clock
    // gaps between calls, not a hardcoded per-frame constant. Would fail if
    // someone reinstated `DT = 0.016`.
    const device = fakeGpuDevice();
    const renderer = await createFlowFieldRenderer({ device, targetFormat: 'rgba16float' });
    await landSpecs(device, [
      ...renderer.pipelineSpecs,
      ...renderer.compute['advect'].pipelineSpecs,
      ...renderer.compute['streamline'].pipelineSpecs,
    ]);
    renderer.upload(mockCube());

    const encoder = device.createCommandEncoder();

    const flow: FlowSettings = {
      enabled: true,
      mode: 'advect',
      intensity: 0.7,
      count: 1000,
      trail: 0.003,
      flowSpeed: 0.06,
      densityBias: 1,
      wander: 0.15,
      boundaryFadeWidth: 0.1,
    };

    // First call has no prior timestamp, so dt is 0 regardless of nowMs.
    renderer.encodeCompute(encoder, flow, 1000);
    // Second call, 20 ms later (within MAX_FRAME_DELTA_SEC) — the renderer's
    // own scratch buffer is reused each write, so the typed array must be
    // COPIED out of writeBuffer's argument here, or every capture below
    // aliases the same (final) values.
    renderer.encodeCompute(encoder, flow, 1020);

    const { writeBuffer } = device.calls;
    expect(writeBuffer).toHaveLength(2);
    const secondArg = writeBuffer[1]!.data as Float32Array;
    const f32 = new Float32Array(secondArg.buffer.slice(0));

    const expectedDtSec = 0.02;
    expect(f32[0]).toBeCloseTo(expectedDtSec, 6);
    expect(f32[2]).toBeCloseTo(flow.flowSpeed * HEAD_SPEED_SCALE * expectedDtSec, 6);
  });

  it('reconcile arms a reseed when mode or count changes and not otherwise', async () => {
    // Observable through encodeCompute's own contract (module header): a seed
    // pass only opens a SECOND beginComputePass call ahead of the integrate
    // pass, so beginComputePass's call count is the renderer's own signal of
    // whether a reseed was pending — no spy on the private `reseed` latch.
    const device = fakeGpuDevice();
    const renderer = await createFlowFieldRenderer({ device, targetFormat: 'rgba16float' });
    await landSpecs(device, [
      ...renderer.pipelineSpecs,
      ...renderer.compute['advect'].pipelineSpecs,
      ...renderer.compute['streamline'].pipelineSpecs,
    ]);
    renderer.upload(mockCube());

    const encoder = device.createCommandEncoder();
    const computePasses = () => device.calls.passes.filter((p) => p.kind === 'compute').length;
    const flow: FlowSettings = {
      enabled: true,
      mode: 'advect',
      intensity: 0.7,
      count: 1000,
      trail: 0.003,
      flowSpeed: 0.06,
      densityBias: 1,
      wander: 0.15,
      boundaryFadeWidth: 0.1,
    };

    // `upload` already armed the first seed; consume it before this test's
    // own reconcile calls so only THEIR effect is under test.
    renderer.encodeCompute(encoder, flow, 1000);
    let before = computePasses();

    // First call only records — no baseline to differ from yet.
    renderer.reconcile({ mode: 'advect', count: 1000 });
    renderer.encodeCompute(encoder, flow, 1010);
    expect(computePasses() - before).toBe(1); // integrate only
    before = computePasses();

    // Same seed again — arms nothing.
    renderer.reconcile({ mode: 'advect', count: 1000 });
    renderer.encodeCompute(encoder, flow, 1020);
    expect(computePasses() - before).toBe(1);
    before = computePasses();

    // count differs from the last value handed in — arms once.
    renderer.reconcile({ mode: 'advect', count: 2000 });
    renderer.encodeCompute(encoder, flow, 1030);
    expect(computePasses() - before).toBe(2); // seed + integrate
  });

  it('clear frees the velocity texture once, idles compute + draw, and a re-upload runs again', async () => {
    const device = fakeGpuDevice();
    const renderer = await createFlowFieldRenderer({ device, targetFormat: 'rgba16float' });
    await landSpecs(device, [
      ...renderer.pipelineSpecs,
      ...renderer.compute['advect'].pipelineSpecs,
      ...renderer.compute['streamline'].pipelineSpecs,
    ]);
    const textures: GPUTexture[] = [];
    const createTexture = device.createTexture.bind(device);
    device.createTexture = (desc) => {
      const texture = createTexture(desc);
      texture.destroy = vi.fn();
      textures.push(texture);
      return texture;
    };
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);
    const count = (method: string) =>
      device.calls.passes.flatMap((p) => p.commands).filter((c) => c.method === method).length;
    const flow = { mode: 'advect', count: 1000, intensity: 1 } as FlowSettings;
    const frame = () => {
      renderer.encodeCompute(encoder, flow, 0);
      renderer.draw(pass, new Float32Array(16), [1, 1], flow, 1);
    };

    renderer.upload(mockCube());
    renderer.clear();
    const [first] = textures;
    expect(first!.destroy).toHaveBeenCalledTimes(1);
    frame();
    expect(device.calls.passes.filter((p) => p.kind === 'compute')).toHaveLength(0);
    expect(count('draw')).toBe(0);

    renderer.upload(mockCube());
    frame();
    expect(device.calls.passes.filter((p) => p.kind === 'compute').length).toBeGreaterThan(0);
    expect(count('draw')).toBe(1);

    renderer.destroy();
    const [, second] = textures;
    expect(first!.destroy).toHaveBeenCalledTimes(1);
    expect(second!.destroy).toHaveBeenCalledTimes(1);
  });
});
