import type { SatellitePointFrame } from '../@types/SatellitePointFrame';
import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { SATELLITE_UNIFORM_LAYOUT } from '../data/satelliteUniformLayout';

/**
 * Fills `scratch` with the frame's `SatelliteUniforms` and uploads it. `sweepSimMs` is the sim
 * time of the sweep the instances hold; the vertex stage extrapolates from it by `dtSec`.
 */
export function writeSatelliteUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  scratch: Float32Array,
  frame: SatellitePointFrame,
  sizePx: number,
  pickBase: number,
): void {
  const m = frame.temeToWorld;
  writeUniforms(SATELLITE_UNIFORM_LAYOUT, scratch, {
    cam: { viewProj: frame.vp, viewportPx: frame.viewportPx, pxPerRad: frame.pxPerRad },
    earthKm: frame.earthKm,
    dtSec: (frame.simMs - frame.sweep.simMs) / 1000,
    temeToWorld0: [m[0], m[1], m[2]],
    opacity: frame.opacity,
    temeToWorld1: [m[3], m[4], m[5]],
    sizePx,
    temeToWorld2: [m[6], m[7], m[8]],
    sunDir: frame.sunDir,
    ambient: frame.ambient,
    classOpacity: frame.classOpacity,
    pickBase,
  });
  device.queue.writeBuffer(buffer, 0, scratch as GPUAllowSharedBufferSource);
}
