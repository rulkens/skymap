import type { Fetcher } from '../../../../packages/shared/src/@types/loading/Fetcher';
import { fetchWithProgress } from '../../../../packages/shared/src/services/loading/fetchWithProgress';
import type { EnvBrdfTable } from '../../../@types/rendering/EnvBrdfTable';

const LUT_BASE = '/lut';
const BYTES_PER_TEXEL = 4;

/**
 * The committed split-sum environment BRDF (`public/lut/envBrdf.{json,bin}`, baked by
 * `tools/lut/buildEnvBrdfLut.ts`). Relative URLs, like the MSDF font atlases: the table rides
 * the static shell (Vite `public/` in dev, Workers Assets in prod), never the R2 catalog
 * manifest.
 */
export const envBrdfFetcher: Fetcher<EnvBrdfTable, void> = async (_req, signal, onProgress) => {
  const metaResponse = await fetch(`${LUT_BASE}/envBrdf.json`, { signal });
  // Without the status check a 404 body reaches `json()` and fails on an opaque parse error.
  if (!metaResponse.ok) throw new Error(`failed to fetch envBrdf.json: ${metaResponse.status}`);
  const meta = (await metaResponse.json()) as Omit<EnvBrdfTable, 'texels'>;
  const texels = await fetchWithProgress(`${LUT_BASE}/envBrdf.bin`, signal, onProgress);
  // A 200 can be the SPA fallback's HTML.
  const expected = meta.width * meta.height * BYTES_PER_TEXEL;
  if (texels.byteLength !== expected) {
    throw new Error(`envBrdf.bin: ${texels.byteLength} bytes, expected ${expected}`);
  }
  return {
    width: meta.width,
    height: meta.height,
    format: meta.format,
    texels: new Uint8Array(texels),
  };
};
