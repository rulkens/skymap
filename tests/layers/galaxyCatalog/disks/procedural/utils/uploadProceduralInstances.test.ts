import { storageBuffer } from '../../../../../../src/services/gpu/resources/storageBuffer';
import { describe, it, expect, vi } from 'vitest';
import type { ProceduralDiskInstance } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/@types/ProceduralDiskInstance';
import { uploadProceduralInstances } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/utils/uploadProceduralInstances';
import { createResource } from '../../../../../../src/services/gpu/resources/createResource';
import { scratchColumns } from '../../../../../../src/services/gpu/resources/scratchColumns';
import { PROCEDURAL_DISK_COLUMNS } from '../../../../../../src/layers/galaxyCatalog/disks/procedural/data/proceduralDiskColumns.constants';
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
    createBuffer: vi.fn((desc: GPUBufferDescriptor) => {
      const buffer = { size: desc.size, destroy: vi.fn() } as unknown as GPUBuffer;
      created.push(buffer);
      return buffer;
    }),
    queue: { writeBuffer: vi.fn() },
  } as unknown as GPUDevice;
  const slot = createResource(
    device,
    storageBuffer({ resizable: true, initialBytes: 1024 }),
    'test.instances',
  );
  const pool = createResource(device, scratchColumns(PROCEDURAL_DISK_COLUMNS), 'test.packed');
  return { device, created, slot, pool };
}

describe('uploadProceduralInstances', () => {
  it('packs the 44-byte record with the pick word as raw u32 bits', () => {
    const { device, slot, pool } = makeDevice();
    const big = (1 << 24) + 1; // not exactly an f32
    uploadProceduralInstances(device, slot, pool, [instance(big)], () => 5);
    const packed = vi.mocked(device.queue.writeBuffer).mock.calls[0]![2] as Float32Array;
    expect(packed.byteLength).toBe(44);
    expect(Array.from(packed.slice(0, 6))).toEqual([1, 2, 3, 4, 0.5, 30]);
    expect(new Uint32Array(packed.buffer)[6]).toBe(packSelection(5, big));
    expect(Array.from(packed.slice(7, 11))).toEqual([1, 0.25, 1, 7]);
  });

  it('keeps the buffer while it fits and regrows (destroying the old) when it does not', () => {
    const { device, created, slot, pool } = makeDevice();
    const first = uploadProceduralInstances(device, slot, pool, [instance(0)], () => 0);
    expect(uploadProceduralInstances(device, slot, pool, [instance(0), instance(1)], () => 0)).toBe(
      first,
    );
    const many = Array.from({ length: 100 }, (_, i) => instance(i));
    const grown = uploadProceduralInstances(device, slot, pool, many, () => 0);
    expect(grown).not.toBe(first);
    expect(created.length).toBeGreaterThanOrEqual(2);
    expect(first.destroy).toHaveBeenCalledOnce();
  });
});
