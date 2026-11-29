/**
 * The chromatin's plan and uploads cost CPU each time they run, and the bench draws every frame:
 * a still camera must reuse the last plan (no writes) yet still draw it, and any move of the
 * camera or the cut must plan afresh, or the chromatin freezes where it was.
 */
import { mat4 } from 'wgpu-matrix';
import { beforeAll, expect, it, vi, type Mock } from 'vitest';
import type { ChromatinCube } from '../../../../../src/layers/retinalCells/chromatin/@types/ChromatinCube';
import type { NucleusMask } from '../../../../../src/layers/retinalCells/chromatin/@types/NucleusMask';
import { CHROMATIN_ITEM_WORDS } from '../../../../../src/layers/retinalCells/chromatin/data/chromatinCube.constants';
import { CHROMATIN_COLOUR } from '../../../../../src/layers/retinalCells/chromatin/data/chromatinLook.constants';
import { createChromatinRenderer } from '../../../../../src/layers/retinalCells/chromatin/render/createChromatinRenderer';
import { BENCH_RENDERER_OPTIONS } from '../../../../../packages/eye-bench/src/data/eyeBench.constants';

const CUBE: ChromatinCube = {
  cubeNm: 1000,
  chunkItems: 64,
  chunkCount: 1,
  kinds: new Float32Array(16),
  dnaEnds: new Float32Array(16),
  chunks: Float32Array.from([-500, -500, -500, 0.5, 500, 500, 500, 0]),
  items: new Uint32Array(64 * CHROMATIN_ITEM_WORDS),
};
const MASK: NucleusMask = {
  originUm: [-1.5, -1.5, -1.5],
  voxelUm: 0.25,
  dims: [12, 12, 12],
  data: new Uint8Array(12 ** 3).fill(255),
};
const NO_CUT = [0, 0, 0, 0] as const;

function mockDevice(): GPUDevice {
  return {
    createShaderModule: vi.fn(() => ({
      getCompilationInfo: () => Promise.resolve({ messages: [] }),
    })),
    createBuffer: vi.fn((descriptor: GPUBufferDescriptor) => ({
      size: descriptor.size,
      destroy: vi.fn(),
    })),
    createBindGroupLayout: vi.fn(() => ({})),
    createBindGroup: vi.fn(() => ({})),
    createPipelineLayout: vi.fn(() => ({})),
    createRenderPipeline: vi.fn(() => ({})),
    createTexture: vi.fn(() => ({ createView: vi.fn(() => ({})), destroy: vi.fn() })),
    createSampler: vi.fn(() => ({})),
    queue: { writeBuffer: vi.fn(), writeTexture: vi.fn() },
  } as unknown as GPUDevice;
}

/** A fresh clip matrix each call, as the bench builds one each frame, from `z` µm out. */
const clipFrom = (z: number): Float32Array =>
  mat4.multiply(
    mat4.perspective(1, 16 / 9, 0.1, 100),
    mat4.lookAt([0.3, 0.2, z], [0, 0, 0], [0, 1, 0]),
  );

beforeAll(() => {
  vi.stubGlobal('GPUBufferUsage', { STORAGE: 1, COPY_DST: 2, INDEX: 4, UNIFORM: 8 });
  vi.stubGlobal('GPUTextureUsage', { TEXTURE_BINDING: 1, COPY_DST: 2 });
  vi.stubGlobal('GPUShaderStage', { VERTEX: 1, FRAGMENT: 2 });
});

it('plans and uploads only when the camera or the cut moves, and draws every frame', () => {
  const device = mockDevice();
  const renderer = createChromatinRenderer(
    device,
    BENCH_RENDERER_OPTIONS,
    CUBE,
    MASK,
    {} as GPUBindGroupLayout,
    null,
  );
  const pass = {
    setBindGroup: vi.fn(),
    setIndexBuffer: vi.fn(),
    setPipeline: vi.fn(),
    drawIndexed: vi.fn(),
  };
  const writes = device.queue.writeBuffer as Mock;
  const frame = (clip: Float32Array, cut: readonly [number, number, number, number] = NO_CUT) => {
    writes.mockClear();
    pass.drawIndexed.mockClear();
    renderer.draw(pass as unknown as GPURenderPassEncoder, clip, cut, CHROMATIN_COLOUR, 1);
    return { writes: writes.mock.calls.length, draws: pass.drawIndexed.mock.calls.length };
  };
  const first = frame(clipFrom(5));
  expect(first.writes).toBeGreaterThan(0);
  expect(first.draws).toBeGreaterThan(0);
  expect(frame(clipFrom(5))).toEqual({ writes: 0, draws: first.draws });
  expect(frame(clipFrom(5.5)).writes).toBeGreaterThan(0);
  expect(frame(clipFrom(5.5), [0, 0, 1, 0.5]).writes).toBeGreaterThan(0);
});
