import type { CosmicWebDensitySourceEntry } from '../../../@types/data/volume/CosmicWebDensitySourceEntry';

export const MCPM_ENTRY = {
  type: 'cosmicWebDensity',
  id: 'mcpm',
  label: 'Cosmic Web (SDSS)',
  allSky: true, // SDSS DR17 VAC, full SDSS volume
  bearsLabel: false,
  bearsMarker: false,
  binBaseName: 'mcpm',
  storage: 'pyramid',
  priority: 70, // the largest single boot payload, and it only reads at the widest rung
  paletteId: 'inferno',
  contrast: 1.7,
  contrastCenter: 0.0,
  densityScale: 18.0,
  envelope: { inner: 0.85, outer: 1.05 },
  exposure: 18.0,
  trim: 0,
} as const satisfies CosmicWebDensitySourceEntry;
