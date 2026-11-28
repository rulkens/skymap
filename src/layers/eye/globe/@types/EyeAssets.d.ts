import type { EyeGeometry } from './geometry/EyeGeometry';
import type { EyeMaps } from './EyeMaps';
import type { EyeRetinaMaterial } from './EyeRetinaMaterial';

/** What the eye slot fetches and holds while resident: the parsed model and the decoded maps. */
export type EyeAssets = {
  readonly geometry: EyeGeometry;
  readonly maps: EyeMaps;
  readonly retinaMaterial: EyeRetinaMaterial;
  /** The shared blue-noise mask's r8 bytes (`BLUE_NOISE_MASK_*`), read by the cut's ghost edge. */
  readonly blueNoiseMask: ArrayBuffer;
};
