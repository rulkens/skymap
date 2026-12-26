import { fake } from '../../../../helpers/fake';
import { describe, expect, it } from 'vitest';

import type { MeshGpuAsset } from '../../../../../tools/scene-workbench/src/render/renderResources';
import { writeMeshMask } from '../../../../../tools/scene-workbench/src/render/writeMeshMask';

const destroyed = new Set<GPUBuffer>();

function fakeBuffer(size: number): GPUBuffer {
  const buffer: GPUBuffer = fake<GPUBuffer>({ size, destroy: () => void destroyed.add(buffer) });
  return buffer;
}

describe('writeMeshMask', () => {
  it('writeMeshMask reallocates and destroys the old buffer when the ring outgrows it', () => {
    const writes: Array<{ buffer: unknown; byteLength: number }> = [];
    const device = fake<GPUDevice>({
      createBuffer: ({ size }: GPUBufferDescriptor) => fakeBuffer(size),
      queue: {
        writeBuffer: (buffer, _offset, data) =>
          void writes.push({ buffer, byteLength: data.byteLength }),
      },
    });
    const original = fakeBuffer(16);
    const asset = fake<MeshGpuAsset>({ kind: 'mesh', mask: original });

    writeMeshMask(device, asset, [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]);

    expect(destroyed.has(original)).toBe(true);
    expect(asset.mask).not.toBe(original);
    expect(asset.mask.size).toBe(40);
    expect(writes).toEqual([{ buffer: asset.mask, byteLength: 40 }]);
  });
});
