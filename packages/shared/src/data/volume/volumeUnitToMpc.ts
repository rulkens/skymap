import type { VolumeUnit } from '../../@types/data/volume/VolumeUnit';

// IAU: the 2012 au and the parsec it defines (1 au subtends 1″), in SI metres. Local rather than
// read from the app's SCALE_UNITS: this package must not import `src/`.
const PC_IN_M = 3.0856775814913673e16;
const AU_IN_M = 1.495978707e11;
const PC_TO_MPC = 1e-6;
const M_TO_MPC = PC_TO_MPC / PC_IN_M;

/** Multiply a length in the unit by this to get Mpc. `Mpc` is exactly 1, so Mpc volumes place bit-identically. */
export const VOLUME_UNIT_TO_MPC: Readonly<Record<VolumeUnit, number>> = {
  Mpc: 1,
  kpc: 1e3 * PC_TO_MPC,
  pc: PC_TO_MPC,
  au: AU_IN_M * M_TO_MPC,
  km: 1e3 * M_TO_MPC,
  m: M_TO_MPC,
  mm: 1e-3 * M_TO_MPC,
  um: 1e-6 * M_TO_MPC,
};
