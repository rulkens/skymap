import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { VESSEL_SCAN_SIZE } from '../data/anatomy.constants';
import { vesselDirectionFromPixels } from './vesselDirectionFromPixels';

/** Reduces the sclera map to a scan grid and finds the direction of its strongest superficial
 * vessel (the most alpha). The 2D canvas's premultiply bends only the colour, never alpha. */
export function findVesselDirection(scleraMap: ImageBitmap): Vec3 | null {
  const canvas = new OffscreenCanvas(VESSEL_SCAN_SIZE, VESSEL_SCAN_SIZE);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) return null;
  context.drawImage(scleraMap, 0, 0, VESSEL_SCAN_SIZE, VESSEL_SCAN_SIZE);
  const { data } = context.getImageData(0, 0, VESSEL_SCAN_SIZE, VESSEL_SCAN_SIZE);
  return vesselDirectionFromPixels(data, VESSEL_SCAN_SIZE);
}
