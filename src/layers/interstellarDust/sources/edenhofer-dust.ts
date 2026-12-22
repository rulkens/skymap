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
  // The 99.9th percentile of the non-empty voxels' code / 255 (13 at 4 and 8 pc, 15 at 2 pc).
  valueCeiling: 0.36,
  // Matches the unstretched glow's mean brightness at dust-sun-ophiuchus (575 then): the stretch
  // lifts both the alpha and the colour up the palette.
  densityScale: 3.5,
  // The map's support is the 1.25 kpc sphere and zero beyond it, so no envelope.
  envelope: { inner: 2, outer: 2 },
  // Past dev 0.5 is now the top percent of the clouds: 4 floods them white.
  exposure: 2,
  trim: 0.31,
} as const satisfies DustVolumeSourceEntry;
