import type { DustVolumeSourceEntry } from '../../../@types/data/volume/DustVolumeSourceEntry';

// Edenhofer et al. 2024 (A&A 685, A82): the 2 pc median cube within 1.25 kpc of the Sun.
export const EDENHOFER_DUST_ENTRY = {
  type: 'dustVolume',
  id: 'edenhofer-dust',
  label: 'Interstellar dust (Edenhofer 2024)',
  allSky: true, // a sphere around the Sun: every direction, out to 1.25 kpc
  bearsLabel: false,
  bearsMarker: false,
  binBaseName: 'edenhofer-dust',
  paletteId: 'dust',
  contrast: 1,
  contrastCenter: 0, // sequential: empty space at t = 0
  densityScale: 150, // the codes are mostly faint: at 1 the glow is invisible against the stars
  // The map's support is the 1.25 kpc sphere and zero beyond it, so no envelope.
  envelope: { inner: 2, outer: 2 },
  exposure: 4,
  trim: 0,
} as const satisfies DustVolumeSourceEntry;
