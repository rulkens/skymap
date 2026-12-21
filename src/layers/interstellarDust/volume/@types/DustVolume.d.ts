import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';

/** The dust pyramid as its slot commits it, at `gain` 1. Every level's codes, the region's too, are
 *  log-scaled to the native peak, so one peak decodes any read to the density optical depth needs. */
export type DustVolume = GpuVolume & {
  /** The sidecar's `levelMax[0]`, ZGR23 per pc. */
  readonly nativePeak: number;
  /** `bakeDustOccupancy`'s codes, one texel per level-0 brick: which bricks the extinction march may skip. The slot frees it with `texture`. */
  readonly occupancyTexture: GPUTexture;
};
