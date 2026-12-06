/** The DebugPanel dust knobs, flattened from four homes: the glow's and the density view's looks,
 *  the extinction's settings, and the core R_V (`settings.extinction.rv`). */
export type DustTuningKey =
  | 'glowIntensity'
  | 'glowContrast'
  | 'glowTrim'
  | 'glowDensityScale'
  | 'glowExposure'
  | 'densityDensityScale'
  | 'densityContrast'
  | 'extinctionDensityScale'
  | 'extinctionScale'
  | 'rv';
