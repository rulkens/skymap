import type { EyeRetinaOct } from './EyeRetinaOct';

/** The OCT scan's six boundary maps with the sidecar that places and decodes them
 *  (`parseRetinaOctLayers`): `codes` is `layers.file` as is, layer-major, then y, then x. */
export type EyeRetinaOctLayers = {
  readonly oct: EyeRetinaOct;
  readonly codes: Uint16Array;
};
