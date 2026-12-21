/**
 * ovalBandSectors — reads the oval's band off the grid along `count` evenly spaced azimuths of
 * its chart: the band's ridge, width and peak probability on each. Each azimuth averages a small
 * fan of rays, so one noisy grid column cannot move a control point.
 */

import type { OvalBandSector } from '../@types/OvalBandSector';
import type { OvalFrame } from '../@types/OvalFrame';
import { sampleOvalOnChart } from './sampleOvalOnChart';

/** The chart distances searched, km: about 2 to 45 degrees from the oval's centre. */
const NEAR_KM = 200;
const FAR_KM = 5000;
const STEP_KM = 25;
/** Probability below this counts as no aurora. */
const FLOOR = 0.02;
const FAN_RAYS = 5;

export function ovalBandSectors(
  oval: Uint8Array,
  frame: OvalFrame,
  count: number,
): OvalBandSector[] {
  const sectorAngle = (2 * Math.PI) / count;
  return Array.from({ length: count }, (_, sector) => {
    let weightSum = 0;
    let radiusSum = 0;
    let squareSum = 0;
    let peak = 0;
    for (let radiusKm = NEAR_KM; radiusKm <= FAR_KM; radiusKm += STEP_KM) {
      let probability = 0;
      for (let ray = 0; ray < FAN_RAYS; ray += 1) {
        const azimuth = (sector + (ray + 0.5) / FAN_RAYS - 0.5) * sectorAngle;
        probability += sampleOvalOnChart(oval, frame, azimuth, radiusKm) / FAN_RAYS;
      }
      const weight = Math.max(probability - FLOOR, 0);
      weightSum += weight;
      radiusSum += weight * radiusKm;
      squareSum += weight * radiusKm * radiusKm;
      peak = Math.max(peak, probability);
    }
    if (weightSum === 0) return { ridgeKm: NaN, widthKm: NaN, peak: 0 };
    const ridgeKm = radiusSum / weightSum;
    return {
      ridgeKm,
      widthKm: Math.sqrt(Math.max(squareSum / weightSum - ridgeKm * ridgeKm, 0)),
      peak,
    };
  });
}
