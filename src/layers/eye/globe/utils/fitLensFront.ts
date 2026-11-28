import type { EyeLensFront } from '../@types/geometry/EyeLensFront';
import { LENS_FRONT_FIT_MM } from '../data/pupilFit.constants';

/**
 * The lens front as a sphere on the axis, from the lens mesh's vertices (xyz mm): those near
 * the axis on its front half (above the mid-depth of the whole lens). r² + z² = 2·zc·z + k is
 * linear in the centre zc, so the fit is closed-form; on the model it is good to about 1 µm.
 */
export function fitLensFront(positions: Float32Array): EyeLensFront {
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let at = 2; at < positions.length; at += 3) {
    minZ = Math.min(minZ, positions[at]!);
    maxZ = Math.max(maxZ, positions[at]!);
  }
  const midZ = 0.5 * (minZ + maxZ);
  const front: [number, number][] = [];
  for (let at = 0; at + 2 < positions.length; at += 3) {
    const radiusSq = positions[at]! ** 2 + positions[at + 1]! ** 2;
    const z = positions[at + 2]!;
    if (z > midZ && radiusSq < LENS_FRONT_FIT_MM ** 2) front.push([radiusSq, z]);
  }
  if (front.length < 2) throw new Error('fitLensFront: no front surface in the lens mesh');
  const meanZ = front.reduce((sum, [, z]) => sum + z, 0) / front.length;
  let szz = 0;
  let szq = 0;
  for (const [radiusSq, z] of front) {
    szz += (z - meanZ) ** 2;
    szq += (z - meanZ) * (radiusSq + z * z);
  }
  if (szz < 1e-18) throw new Error('fitLensFront: the front vertices are flat');
  const centreZMm = szq / (2 * szz);
  const meanSq = front.reduce((sum, [radiusSq, z]) => sum + radiusSq + (z - centreZMm) ** 2, 0);
  return { centreZMm, radiusMm: Math.sqrt(meanSq / front.length) };
}
