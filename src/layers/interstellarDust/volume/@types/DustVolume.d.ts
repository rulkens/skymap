import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';

/** The dust pyramid as its slot commits it: the texture, plus the sidecar's per-level peaks, since
 *  each level's codes are log-scaled to its own peak and optical depth needs the physical value. */
export type DustVolume = GpuVolume & {
  /** Raw peak per pyramid level, 0 = native (the region's codes); the sidecar's `levelMax`. */
  readonly levelMax: readonly [number, number, number, number];
};
