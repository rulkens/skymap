import type { VolumePyramidFieldRow } from '../../@types/volumes/VolumePyramidFieldRow';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { MCPM_ENTRY } from '../../../src/layers/cosmicWebDensity/sources/mcpm';
import { MCPM_2MRS_ENTRY } from '../../../src/layers/cosmicWebDensity/sources/mcpm-2mrs';
import { EDENHOFER_DUST_ENTRY } from '../../../src/layers/interstellarDust/sources/edenhofer-dust';
import { DUST_ZERO_BELOW_RAW } from './dustZeroBelowRaw';

// MCPM grid constants from its export_metadata.txt (resolution, size, centre).
const MCPM_GRID: Vec3 = [712, 1200, 728];
const MCPM_VOXEL_MPC = 0.78131; // 556.288 Mpc / 712
const MCPM_CENTRE_MPC: Vec3 = [-239.469, -16.5618, 201.275];

// 2MRS: workbench trace 2mrs/mcpm-20261203-1451 (624 x 640 x 632 at 0.75 Mpc), zero-padded to
// 672 x 672 x 632 by `convert-workbench-export`, whose closing table gives these and nativePeak.
const TWOMRS_GRID: Vec3 = [672, 672, 632];
const TWOMRS_ORIGIN_MPC: Vec3 = [-240.5420150756836, -246.93067169189453, -251.3658447265625];

/** Keyed by the builder's CLI argument; the one place a field name is written. Boxes obey the crop rule (spec §4); the builder checks. */
export const VOLUME_PYRAMID_FIELDS: Readonly<Record<string, VolumePyramidFieldRow>> = {
  mcpm: {
    id: MCPM_ENTRY.binBaseName,
    npy: { dir: 'mcpm.dir', stem: 'mcpm_sdss' },
    nativePeak: 134143.296875,
    gridDims: MCPM_GRID,
    unit: 'Mpc',
    voxelSize: MCPM_VOXEL_MPC,
    origin: [0, 1, 2].map(
      (a) => MCPM_CENTRE_MPC[a]! - 0.5 * MCPM_GRID[a]! * MCPM_VOXEL_MPC,
    ) as Vec3,
    frame: 'equatorial-cartesian',
    dataBox: { originVox: [40, 40, 40], dims: [672, 1152, 648] },
    zeroBelowRaw: 0,
  },
  'mcpm-2mrs': {
    id: MCPM_2MRS_ENTRY.binBaseName,
    npy: { dir: 'mcpm-workbench.dir', stem: '2mrs/mcpm_2mrs' },
    nativePeak: 4080,
    gridDims: TWOMRS_GRID,
    unit: 'Mpc',
    voxelSize: 0.75,
    origin: TWOMRS_ORIGIN_MPC,
    frame: 'equatorial-cartesian',
    dataBox: { originVox: [0, 0, 0], dims: TWOMRS_GRID },
    // Codes below a fifth of the log scale: near-empty voxels that cost size without showing.
    zeroBelowRaw: Math.expm1(0.2 * Math.log1p(4080)),
  },
  // extractDustCube.py's grid: 1248 voxel centres at -1247..+1247 pc, so the box edge is ±1248.
  'edenhofer-dust': {
    id: EDENHOFER_DUST_ENTRY.binBaseName,
    npy: { dir: 'edenhofer.cache-dir', stem: 'edenhofer_median' },
    nativePeak: 0, // set from the full extractor run
    gridDims: [1248, 1248, 1248],
    unit: 'pc',
    voxelSize: 2,
    origin: [-1248, -1248, -1248],
    frame: 'galactic',
    dataBox: { originVox: [0, 0, 0], dims: [1248, 1248, 1248] },
    zeroBelowRaw: DUST_ZERO_BELOW_RAW,
  },
};
