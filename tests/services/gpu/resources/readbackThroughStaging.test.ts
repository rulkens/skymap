import { describe, expect, it, vi } from 'vitest';

import { readbackThroughStaging } from '../../../../src/services/gpu/resources/readbackThroughStaging';

vi.stubGlobal('GPUMapMode', { READ: 1 });

function fakeStaging() {
  const log: string[] = [];
  const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
  const staging = {
    label: 'staging',
    mapAsync: async () => void log.push('map'),
    getMappedRange: () => bytes,
    unmap: () => void log.push('unmap'),
  } as unknown as GPUBuffer;
  const device = {
    createCommandEncoder: () => ({ finish: () => 'cmd' }),
    queue: { submit: (c: unknown[]) => void log.push(`submit:${String(c[0])}`) },
  } as unknown as GPUDevice;
  return { staging, device, log };
}

describe('readbackThroughStaging', () => {
  it('copies, submits, maps, decodes the mapped range and unmaps', async () => {
    const { staging, device, log } = fakeStaging();
    const out = await readbackThroughStaging(
      device,
      staging,
      () => log.push('copy'),
      (m) => Array.from(new Uint8Array(m)),
    );
    expect(out).toEqual([1, 2, 3, 4]);
    expect(log).toEqual(['copy', 'submit:cmd', 'map', 'unmap']);
  });

  it('skips the GPU work and returns null when already aborted', async () => {
    const { staging, device, log } = fakeStaging();
    const ctl = new AbortController();
    ctl.abort();
    const out = await readbackThroughStaging(
      device,
      staging,
      () => log.push('copy'),
      () => 1,
      ctl.signal,
    );
    expect(out).toBeNull();
    expect(log).toEqual([]);
  });

  it('unmaps when decode throws, and the next request still runs', async () => {
    const { staging, device, log } = fakeStaging();
    const bad = readbackThroughStaging(
      device,
      staging,
      () => {},
      () => {
        throw new Error('boom');
      },
    );
    await expect(bad).rejects.toThrow('boom');
    expect(log).toContain('unmap');
    const ok = await readbackThroughStaging(
      device,
      staging,
      () => {},
      () => 7,
    );
    expect(ok).toBe(7);
  });
});
