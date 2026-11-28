/**
 * eyeFetcher — the model, every map and the retina maps' decode in one request, progress summed
 * across the files. Every map's alpha is data (relief, optical depth), not coverage, so they
 * decode with no premultiplication and no colour-space conversion.
 */

import type { Fetcher } from '../../../../../packages/shared/src/@types/loading/Fetcher';
import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import {
  BLUE_NOISE_MASK_SIZE,
  BLUE_NOISE_MASK_SLICES,
} from '../../../../data/volume/blueNoiseMask';
import { fetchBlueNoiseMask } from '../../../../utils/loading/fetchBlueNoiseMask';
import type { EyeAssets } from '../@types/EyeAssets';
import type { EyeMaps } from '../@types/EyeMaps';
import type { EyeNerveSheathChart } from '../@types/EyeNerveSheathChart';
import type { EyeRetinaMaterial } from '../@types/EyeRetinaMaterial';
import type { EyeRetinaOct } from '../@types/retinaOct/EyeRetinaOct';
import {
  EYE_MAP_FILES,
  EYE_MODEL_FILE,
  EYE_NERVE_SHEATH_CHART_FILE,
  EYE_RETINA_MATERIAL_FILE,
  EYE_RETINA_OCT_FILE,
} from '../data/eyeAssetFiles.constants';
import { parseEyeGlb } from './parseEyeGlb';
import { parseRetinaOctLayers } from './parseRetinaOctLayers';

const MAP_KEYS = Object.keys(EYE_MAP_FILES) as (keyof EyeMaps)[];

export const eyeFetcher: Fetcher<EyeAssets, void> = async (_req, signal, onProgress) => {
  const fileCount = 6 + MAP_KEYS.length;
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
  const maskOf = () =>
    fetchBlueNoiseMask(BLUE_NOISE_MASK_SIZE ** 2 * BLUE_NOISE_MASK_SLICES, signal, (l, t) => {
      loaded.set('blueNoise', l);
      totals.set('blueNoise', t);
      onProgress(sum(loaded), totals.size === fileCount ? sum(totals) : 0);
    });
  const bitmapOf = async (name: string) =>
    createImageBitmap(new Blob([await bytesOf(name)]), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
  const retinaOctOf = async () => {
    const json = await bytesOf(EYE_RETINA_OCT_FILE);
    const oct = JSON.parse(new TextDecoder().decode(json)) as EyeRetinaOct;
    const besideIt = EYE_RETINA_OCT_FILE.replace(/[^/]+$/, oct.layers.file);
    return parseRetinaOctLayers(oct, await bytesOf(besideIt));
  };
  const [glb, retinaJson, sheathJson, blueNoiseMask, retinaOct, ...bitmaps] = await Promise.all([
    bytesOf(EYE_MODEL_FILE),
    bytesOf(EYE_RETINA_MATERIAL_FILE),
    bytesOf(EYE_NERVE_SHEATH_CHART_FILE),
    maskOf(),
    retinaOctOf(),
    ...MAP_KEYS.map((key) => bitmapOf(EYE_MAP_FILES[key])),
  ]);
  const maps = Object.fromEntries(MAP_KEYS.map((key, i) => [key, bitmaps[i]])) as EyeMaps;
  const retinaMaterial = JSON.parse(new TextDecoder().decode(retinaJson)) as EyeRetinaMaterial;
  const nerveSheathChart = JSON.parse(new TextDecoder().decode(sheathJson)) as EyeNerveSheathChart;
  return {
    geometry: parseEyeGlb(glb),
    maps,
    retinaMaterial,
    blueNoiseMask,
    retinaOct,
    nerveSheathChart,
  };
};
