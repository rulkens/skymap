import { STAR_GRAIN_SIZE, STAR_GRAIN_WORKGROUP_SIZE } from '../data/starGrainVolume.constants';

/** Workgroups per axis to cover mip level `mip`. */
export function starGrainGroups(mip: number): number {
  return Math.ceil((STAR_GRAIN_SIZE >> mip) / STAR_GRAIN_WORKGROUP_SIZE);
}
