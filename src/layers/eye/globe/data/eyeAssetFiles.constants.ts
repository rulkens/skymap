import type { EyeMaps } from '../@types/EyeMaps';

/** The eye's published files, as logical names `dataUrl` resolves (built by `npm run build-eye`). */
export const EYE_MODEL_FILE = 'eye/whole-eye.glb';

/** One raster map per entry: a new map is one line here plus its field in `EyeMaps`. */
export const EYE_MAP_FILES = {
  iris: 'eye/iris-polar-relief.png',
  sclera: 'eye/sclera-disc.png',
  retinaMaterial: 'eye/retina-material.png',
  retinaRelief: 'eye/retina-relief.png',
  tissue: 'eye/tissue-map.png',
} as const satisfies Record<keyof EyeMaps, string>;

/** The retina maps' decode constants and projection (`EyeRetinaMaterial`). */
export const EYE_RETINA_MATERIAL_FILE = 'eye/retina-material.json';

export const EYE_ENVIRONMENT_DIR = 'eye/env';
