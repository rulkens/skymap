import { diskQuadExtentMpc } from '../../lod/utils/diskQuadExtentMpc';
import { GLOW_DIAMETER_RATIO } from '../../appearance/data/glowDiameterRatio.constants';

const ARCMIN_PER_RAD = (180 * 60) / Math.PI;

// SDSS ImgCutout publishes no scale limit; measured, it answers from 0.047 to 600 "/px, but takes
// 23 s at 600, near the fetch deadline. 240' is 112 "/px at 128 px; hips2fits caps only pixels.
const MIN_ARCMIN = 0.1;
const MAX_ARCMIN = 240;

/**
 * The side of the sky cutout to request for a survey galaxy's disk photo: the angle its quad
 * covers as seen from Earth, shrunk so the galaxy in the photo fills the soft glow.
 * `distanceMpc` is the galaxy's scene distance from Earth, the world origin.
 */
export function surveyCutoutFovArcmin(diameterKpc: number, distanceMpc: number): number {
  const fieldMpc = diskQuadExtentMpc(diameterKpc) / GLOW_DIAMETER_RATIO;
  const fov = (fieldMpc / distanceMpc) * ARCMIN_PER_RAD;
  return Math.min(MAX_ARCMIN, Math.max(MIN_ARCMIN, fov));
}
