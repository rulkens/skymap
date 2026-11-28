import type { EyeSurface } from '../../@types/geometry/EyeSurface';
import { EYE_SHELL_MATERIALS } from '../../data/eyeGlbNodes.constants';
import { meshCentroid } from './meshCentroid';

/** The optic nerve's cut end as the `NERVE_CUT_*` overrides (eye mm): its centroid, which with
 * the globe centre gives the nerve's axis (shaders/eye/clip.wesl `nerveEndMm`). A model without
 * a nerve sets none, so the shaders' defaults stand. */
export function nerveEndConstants(opticNerve: readonly EyeSurface[]): Record<string, number> {
  if (opticNerve.length === 0) return {};
  const cut = opticNerve.filter((surface) => surface.material === EYE_SHELL_MATERIALS.nerveCut);
  const [x, y, z] = meshCentroid(cut.length > 0 ? cut : opticNerve);
  return { NERVE_CUT_X: x, NERVE_CUT_Y: y, NERVE_CUT_Z: z };
}
