import { describe, it, expect } from 'vitest';

import { envBrdfFetcher } from '../../../../src/services/loading/fetchers/envBrdfFetcher';
import { useFetchMock } from '../../../setup/fetchMock';

const SIGNAL = new AbortController().signal;

describe('envBrdfFetcher', () => {
  const fetch = useFetchMock();

  it("pairs the json's size and format with the bin's texels", async () => {
    const meta = { width: 8, height: 4, format: 'rg16float', samples: 16 };
    const texels = new Uint16Array(8 * 4 * 2).fill(7);
    fetch.mock.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('.json')
          ? new Response(JSON.stringify(meta), { status: 200 })
          : new Response(texels.buffer, { status: 200 }),
      ),
    );

    const table = await envBrdfFetcher(undefined, SIGNAL, () => {});

    expect(table).toMatchObject({ width: 8, height: 4, format: 'rg16float' });
    expect(table.texels).toEqual(new Uint8Array(texels.buffer));
  });

  it("rejects a bin of the wrong size, as an SPA fallback's 200 is", async () => {
    fetch.mock.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('.json')
          ? new Response(JSON.stringify({ width: 8, height: 4, format: 'rg16float' }), {
              status: 200,
            })
          : new Response('<!doctype html>', { status: 200 }),
      ),
    );
    await expect(envBrdfFetcher(undefined, SIGNAL, () => {})).rejects.toThrow('expected 128');
  });

  it('rejects on a missing json rather than parsing the 404 body', async () => {
    fetch.mock.mockResolvedValue(new Response('not found', { status: 404 }));
    await expect(envBrdfFetcher(undefined, SIGNAL, () => {})).rejects.toThrow('envBrdf.json: 404');
  });
});
