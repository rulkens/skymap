import { describe, it, expect, vi } from 'vitest';
import type { ProceduralInstancesGpu } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/@types/ProceduralInstancesGpu';
import type { ProceduralDiskInstance } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/@types/ProceduralDiskInstance';
import { uploadProceduralInstances } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/utils/uploadProceduralInstances';
import { packSelection } from '../../../../../../src/data/selectionEncoding';

const instance = (localIdx: number): ProceduralDiskInstance => ({
  x: 1,
  y: 2,
  z: 3,
  sizeWorldMpc: 4,
  axisRatio: 0.5,
  positionAngleDeg: 30,
  colourIndex: 1,
  crossfadeAlpha: 0.25,
  procFadeOut: 1,
  source: 'sdss' as never,
  localIdx,
  sbAmp: 7,
});

function makeDevice() {
  const created: GPUBuffer[] = [];
  const device = {
    createBuffer: vi.fn(() => {
      const buffer = { destroy: vi.fn() } as unknown as GPUBuffer;
      created.push(buffer);
      return buffer;
    }),
    queue: { writeBuffer: vi.fn() },
  } as unknown as GPUDevice;
  return { device, created };
}

describe('uploadProceduralInstances', () => {
  it('packs the 16-float record with the pick word as raw u32 bits and a zeroed hi-res slot', () => {
    const { device } = makeDevice();
    const gpu = new Map<string, ProceduralInstancesGpu>();
    const big = (1 << 24) + 1; // not exactly an f32
    uploadProceduralInstances(device, gpu, [instance(big)], () => 5);
    const { packed } = gpu.get('instances')!;
    expect(Array.from(packed.slice(0, 6))).toEqual([1, 2, 3, 4, 0.5, 30]);
    expect(new Uint32Array(packed.buffer)[6]).toBe(packSelection(5, big));
    expect(Array.from(packed.slice(8, 16))).toEqual([1, 0.25, 1, 7, 0, 0, 0, 0]);
  });

  it('keeps the buffer while it fits and regrows (destroying the old) when it does not', () => {
    const { device, created } = makeDevice();
    const gpu = new Map<string, ProceduralInstancesGpu>();
    const first = uploadProceduralInstances(device, gpu, [instance(0)], () => 0);
    expect(uploadProceduralInstances(device, gpu, [instance(0), instance(1)], () => 0)).toBe(first);
    const many = Array.from({ length: 100 }, (_, i) => instance(i));
    const grown = uploadProceduralInstances(device, gpu, many, () => 0);
    expect(grown).not.toBe(first);
    expect(created).toHaveLength(2);
    expect(first.destroy).toHaveBeenCalledOnce();
  });
});
