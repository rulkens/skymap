import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import { EYE_CENTRE_MM, SIGHT_SHELL_INSET_MM } from '../../data/eyeBench.constants';

/** 2° bins: the sclera's radius changes by under 0.1 mm across one, well inside the inset. */
const BINS = 90;

/** The opaque shell a sight line meets, per polar angle from the optical axis (bin i spans
 * i·180/BINS degrees): the sclera's least distance from the eye centre in that bin, less the inset.
 * NaN where the sclera has no vertex, the cornea's cone: that is the eye's front opening. */
export function sightShellRadii(sclera: EyeMeshPart): Float32Array {
  const radii = new Float32Array(BINS).fill(Number.NaN);
  const p = sclera.positions;
  for (let i = 0; i + 2 < p.length; i += 3) {
    const z = p[i + 2]! - EYE_CENTRE_MM[2];
    const r = Math.hypot(p[i]! - EYE_CENTRE_MM[0], p[i + 1]! - EYE_CENTRE_MM[1], z);
    const bin = Math.min(BINS - 1, Math.floor((Math.acos(z / r) / Math.PI) * BINS));
    const inset = r - SIGHT_SHELL_INSET_MM;
    if (!(radii[bin]! <= inset)) radii[bin] = inset;
  }
  return radii;
}
