/**
 * eyeFetcher — the model and every map in one request, progress summed across the files. Both
 * maps' alpha is data (blur, relief), not coverage, so they decode with no premultiplication and
 * no colour-space conversion.
 */

import type { Fetcher } from '../../../../../packages/shared/src/@types/loading/Fetcher';
import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import type { EyeAssets } from '../@types/EyeAssets';
import type { EyeMaps } from '../@types/EyeMaps';
import { EYE_MAP_FILES, EYE_MODEL_FILE } from '../data/eyeAssetFiles.constants';
import { parseEyeGlb } from './parseEyeGlb';

const MAP_KEYS = Object.keys(EYE_MAP_FILES) as (keyof EyeMaps)[];

export const eyeFetcher: Fetcher<EyeAssets, void> = async (_req, signal, onProgress) => {
  const fileCount = 1 + MAP_KEYS.length;
  const loaded = new Map<string, number>();
  const totals = new Map<string, number>();
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const bytesOf = (name: string) =>
    fetchWithProgress(dataUrl(name), signal, (l, t) => {
      loaded.set(name, l);
      totals.set(name, t);
      // 0 means "no total" until every file has reported a length.
      onProgress(sum(loaded), totals.size === fileCount ? sum(totals) : 0);
    });
  const bitmapOf = async (name: string) =>
    createImageBitmap(new Blob([await bytesOf(name)]), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
  const [glb, ...bitmaps] = await Promise.all([
    bytesOf(EYE_MODEL_FILE),
    ...MAP_KEYS.map((key) => bitmapOf(EYE_MAP_FILES[key])),
  ]);
  const maps = Object.fromEntries(MAP_KEYS.map((key, i) => [key, bitmaps[i]])) as EyeMaps;
  return { geometry: parseEyeGlb(glb), maps };
};
