import { describe, it, expect, vi } from 'vitest';
import { mat4 } from 'wgpu-matrix';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import {
  createConstellationRenderer,
  CONSTELLATION_UNIFORM_BYTES,
  CONSTELLATION_HALFWIDTH_F32,
  CONSTELLATION_INTENSITY_F32,
  CONSTELLATION_COLOR_F32,
} from '../../../../../src/layers/constellations/figures/render/constellationRenderer';
import { CAMERA_UNIFORM_BYTES } from '../../../../../src/services/gpu/lib/cameraUniforms';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import type { ConstellationsArtifact } from '../../../../../src/layers/constellations/figures/@types/ConstellationsArtifact';
import type { ConstellationRenderer } from '../../../../../src/layers/constellations/figures/@types/ConstellationRenderer';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

function renderPass(device: GPUDevice): GPURenderPassEncoder {
  return device
    .createCommandEncoder()
    .beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);
}

const drawArgs = (
  pass: GPURenderPassEncoder,
  camPos: Vec3 = [0, 0, 0],
): Parameters<ConstellationRenderer['draw']> => [
  pass,
  mat4.identity() as Float32Array,
  [1, 1],
  1,
  1,
  1,
  1,
  camPos,
  [1, 1, 1],
];

function oneSegmentArtifact(): ConstellationsArtifact {
  return {
    version: 1,
    constellations: [
      {
        name: 'Test',
        labelAnchorPc: [0, 0, 0],
        segments: [{ aPc: [1, 2, 3], aAppMag: 0.5, bPc: [4, 5, 6], bAppMag: 1.5 }],
      },
    ],
  };
}

describe('createConstellationRenderer.hasData', () => {
  it('is false before upload, true after a non-empty artifact', async () => {
    const device = fakeGpuDevice();
    const renderer = await createConstellationRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);
    expect(renderer.hasData()).toBe(false);
    renderer.upload(oneSegmentArtifact());
    expect(renderer.hasData()).toBe(true);
  });

  it('stays false when the uploaded artifact has zero segments', async () => {
    const device = fakeGpuDevice();
    const renderer = await createConstellationRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);
    renderer.upload({ version: 1, constellations: [] });
    expect(renderer.hasData()).toBe(false);
  });
});

describe('createConstellationRenderer.clear', () => {
  it('frees the instance buffer once, stops drawing, and draws again after a re-upload', async () => {
    const device = fakeGpuDevice();
    const created: GPUBuffer[] = [];
    const createBuffer = device.createBuffer.bind(device);
    device.createBuffer = (desc) => {
      const buffer = createBuffer(desc);
      buffer.destroy = vi.fn();
      created.push(buffer);
      return buffer;
    };
    const renderer = await createConstellationRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);
    const instanceBuffers = () =>
      created.filter((b) => b.label === 'constellations-instance-buffer');
    const pass = renderPass(device);
    const drawCount = () =>
      device.calls.passes[0]!.commands.filter((c) => c.method === 'drawIndexed').length;
    const draw = () => renderer.draw(...drawArgs(pass));

    renderer.upload(oneSegmentArtifact());
    renderer.clear();
    const [first] = instanceBuffers();
    expect(first!.destroy).toHaveBeenCalledTimes(1);
    expect(renderer.hasData()).toBe(false);
    draw();
    expect(drawCount()).toBe(0);

    renderer.upload(oneSegmentArtifact());
    draw();
    expect(drawCount()).toBe(1);

    renderer.destroy();
    const [, second] = instanceBuffers();
    expect(first!.destroy).toHaveBeenCalledTimes(1);
    expect(second!.destroy).toHaveBeenCalledTimes(1);
  });
});

/**
 * The precision seam (Item 4): `draw` re-expresses each cached ABSOLUTE endpoint
 * camera-relative (`pos − camPos`) into the instance buffer every frame, pairing
 * with the caller's f64-rebased vp — the `starPointsPass` fix that kills the
 * close-approach cancellation. This pins that the per-frame instance write is the
 * absolute endpoints minus camPos, with the apparent-magnitude slots passed
 * through untouched.
 */
describe('createConstellationRenderer.draw camera-relative write', () => {
  it('uploads endpoints as (absolute − camPos) with magnitudes untouched', async () => {
    const device = fakeGpuDevice();
    const renderer = await createConstellationRenderer(device, 'rgba16float');
    await compiled(device, ...renderer.pipelineSpecs);
    renderer.upload(oneSegmentArtifact()); // aPc [1,2,3] mag 0.5, bPc [4,5,6] mag 1.5

    const PC = SCALE_UNITS.PC_TO_MPC;
    const camPos: Vec3 = [0.5 * PC, 1 * PC, 1.5 * PC];
    device.calls.writeBuffer.length = 0;
    renderer.draw(...drawArgs(renderPass(device), camPos));

    // The instance write is the only writeBuffer whose payload is a Float32Array
    // (uniform + fade writes hand ArrayBuffers).
    const instanceWrite = device.calls.writeBuffer.find((c) => c.data instanceof Float32Array);
    expect(instanceWrite).toBeDefined();
    const data = instanceWrite!.data as Float32Array;
    // aWorld = aPc·PC − camPos; magnitudes pass through.
    expect(data[0]).toBeCloseTo(1 * PC - camPos[0], 12);
    expect(data[1]).toBeCloseTo(2 * PC - camPos[1], 12);
    expect(data[2]).toBeCloseTo(3 * PC - camPos[2], 12);
    expect(data[3]).toBe(Math.fround(0.5));
    // bWorld = bPc·PC − camPos.
    expect(data[4]).toBeCloseTo(4 * PC - camPos[0], 12);
    expect(data[5]).toBeCloseTo(5 * PC - camPos[1], 12);
    expect(data[6]).toBeCloseTo(6 * PC - camPos[2], 12);
    expect(data[7]).toBe(Math.fround(1.5));
  });
});

/**
 * Uniform byte-layout parity with `shaders/constellations/io.wesl`'s `Uniforms`
 * struct: the two scalar params must sit immediately AFTER the shared 80-byte
 * CameraUniforms prefix (halfWidthPx at byte 80, intensity at 84), and the whole
 * struct must round up to a 16-byte multiple. Drift here is invisible until the
 * GPU reads the wrong offset (or iOS drops the frame) — the WGSL/TS parity
 * keep-rule. Tied to the shared `CAMERA_UNIFORM_BYTES` so a change to the prefix
 * size is caught, not restated.
 */
describe('constellation uniform layout parity', () => {
  it('places halfWidthPx + intensity right after the camera prefix, in a 16-aligned struct', () => {
    expect(CONSTELLATION_HALFWIDTH_F32 * 4).toBe(CAMERA_UNIFORM_BYTES); // byte 80
    expect(CONSTELLATION_INTENSITY_F32 * 4).toBe(CAMERA_UNIFORM_BYTES + 4); // byte 84
    expect(CONSTELLATION_UNIFORM_BYTES % 16).toBe(0);
    expect(CONSTELLATION_UNIFORM_BYTES).toBeGreaterThanOrEqual(CAMERA_UNIFORM_BYTES + 8);
  });

  it('aligns the lineColor vec3 to a 16-byte boundary that fits inside the struct', () => {
    // vec3<f32> requires 16-byte alignment; the WGSL struct places it at byte 96,
    // so a misaligned f32-index here would make the GPU read the wrong lanes.
    expect((CONSTELLATION_COLOR_F32 * 4) % 16).toBe(0);
    expect(CONSTELLATION_COLOR_F32 * 4 + 12).toBeLessThanOrEqual(CONSTELLATION_UNIFORM_BYTES);
  });
});
