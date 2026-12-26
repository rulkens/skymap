import { describe, it, expect } from 'vitest';
import { columnsFor } from '../../../../src/services/gpu/resources/columnsFor';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { scratchColumns } from '../../../../src/services/gpu/resources/scratchColumns';

const device = {} as GPUDevice;
const make = () =>
  createResource(device, scratchColumns({ pos: { floats: 3 }, id: { u32s: 1 } }), 'test.cols');

describe('columnsFor', () => {
  it('sizes each column by its per-record size at a power-of-two capacity, typed per column', () => {
    const columns = columnsFor(device, make(), 17);
    expect(columns.pos).toBeInstanceOf(Float32Array);
    expect(columns.id).toBeInstanceOf(Uint32Array);
    expect([columns.pos.length, columns.id.length]).toEqual([32 * 3, 32]);
  });

  it('hands back the same arrays while the count fits, new ones when it outgrows', () => {
    const pool = make();
    const first = columnsFor(device, pool, 10);
    expect(columnsFor(device, pool, 16)).toBe(first);
    expect(columnsFor(device, pool, 17)).not.toBe(first);
  });
});
