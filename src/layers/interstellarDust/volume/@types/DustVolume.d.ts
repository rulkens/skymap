import type { GpuVolume } from '../../../../@types/rendering/GpuVolume';

/** The dust pyramid as its slot commits it, at `gain` 1. Every level's codes, the region's too, are
 *  cube roots of v / codeTop, so one scale decodes any read to the density optical depth needs. */
export type DustVolume = GpuVolume & {
  /** The sidecar's `codeTop`, ZGR23 per pc. */
  readonly codeTop: number;
};
