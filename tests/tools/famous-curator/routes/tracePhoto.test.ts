import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { recipePath } from '../../../../tools/famous-curator/plugin/paths';
import { UpstreamError } from '../../../../tools/famous-curator/plugin/routes/resolve';
import { handleTracePhoto } from '../../../../tools/famous-curator/plugin/routes/tracePhoto';

describe('handleTracePhoto', () => {
  const root = mkdtempSync(join(tmpdir(), 'trace-photo-'));
  afterEach(() => {
    vi.unstubAllGlobals();
    rmSync(root, { recursive: true, force: true });
  });

  it('reports a refused download as an upstream failure, in words for the panel', async () => {
    const path = recipePath(root, 'x');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(
      path,
      JSON.stringify({
        version: 1,
        id: 'x',
        crop: { x: 0, y: 0, width: 1, height: 1 },
        starnet: { stride: 256, upsample: false },
        alpha: { blackPoint: 0, whitePoint: 1, gamma: 1 },
        metadata: { sourceUrl: 'https://www.example.invalid/page', license: 'l', author: 'a' },
        processedAt: '2026-01-01',
      }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 403 })),
    );

    const error = await handleTracePhoto(root, 'x').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UpstreamError);
    expect((error as Error).message).toBe(
      'Photo not available: example.invalid refused the download',
    );
  });
});
