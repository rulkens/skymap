import type { EyeGeometry } from './geometry/EyeGeometry';
import type { EyeMaps } from './EyeMaps';
import type { EyeNerveSheathChart } from './EyeNerveSheathChart';
import type { EyeRetinaMaterial } from './EyeRetinaMaterial';
import type { EyeRetinaOctLayers } from './retinaOct/EyeRetinaOctLayers';

/** What the eye slot fetches and holds while resident: the parsed model and the decoded maps. */
export type EyeAssets = {
  readonly geometry: EyeGeometry;
  readonly maps: EyeMaps;
  readonly retinaMaterial: EyeRetinaMaterial;
  readonly retinaOct: EyeRetinaOctLayers;
  readonly nerveSheathChart: EyeNerveSheathChart;
  /** The shared blue-noise mask's r8 bytes (`BLUE_NOISE_MASK_*`), read by the cut's ghost edge. */
  readonly blueNoiseMask: ArrayBuffer;
};
