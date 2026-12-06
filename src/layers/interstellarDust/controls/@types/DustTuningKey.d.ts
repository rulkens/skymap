/** The DebugPanel dust knobs, flattened from three homes: the glow's look, the extinction's
 *  settings, and the core R_V (`settings.extinction.rv`). */
export type DustTuningKey =
  | 'glowIntensity'
  | 'glowContrast'
  | 'glowTrim'
  | 'glowDensityScale'
  | 'glowExposure'
  | 'extinctionDensityScale'
  | 'extinctionScale'
  | 'rv';
