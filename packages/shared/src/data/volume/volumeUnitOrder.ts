import type { VolumeUnit } from '../../@types/data/volume/VolumeUnit';

/** SCFD's unit byte: the index here. Append only: a reorder silently rescales every baked file. */
export const VOLUME_UNIT_ORDER: readonly VolumeUnit[] = [
  'Mpc',
  'kpc',
  'pc',
  'au',
  'km',
  'm',
  'mm',
  'um',
];
