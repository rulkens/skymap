import type { EyeMaps } from '../@types/EyeMaps';

/** The eye's published files, as logical names `dataUrl` resolves (built by `npm run build-eye`). */
export const EYE_MODEL_FILE = 'eye/whole-eye.glb';

/** One raster map per entry: a new map is one line here plus its field in `EyeMaps`. */
export const EYE_MAP_FILES = {
  iris: 'eye/iris-polar-relief.png',
  sclera: 'eye/sclera-disc.png',
  nerveSheath: 'eye/nerve-sheath.png',
  retinaMaterial: 'eye/retina-material.png',
  retinaRelief: 'eye/retina-relief.png',
  tissue: 'eye/tissue-map.png',
} as const satisfies Record<keyof EyeMaps, string>;

/** The retina maps' decode constants and projection (`EyeRetinaMaterial`). */
export const EYE_RETINA_MATERIAL_FILE = 'eye/retina-material.json';

/** The nerve sheath map's chart (`EyeNerveSheathChart`). */
export const EYE_NERVE_SHEATH_CHART_FILE = 'eye/nerve-sheath.json';

/** The retina's OCT sidecar (`EyeRetinaOct`); its boundary maps are the file it names beside it. */
export const EYE_RETINA_OCT_FILE = 'eye/retina-oct.json';

/** The muscles' tiling fine-detail map (shaders/eye/muscleFragment.wesl), fetched on their first draw. */
export const EYE_MUSCLE_DETAIL_FILE = 'eye/muscle-detail.png';

/** The fovea's capillary net (shaders/eye/retina.wesl `foveaCapillaries`), fetched on the retina's
 * first draw. */
export const EYE_FOVEA_DETAIL_FILE = 'eye/fovea-detail.png';

export const EYE_ENVIRONMENT_DIR = 'eye/env';
