/** The DebugPanel dust knobs, flattened from four homes: the glow's and the density view's looks,
 *  the extinction's settings, and core's reddening law (`settings.extinction`). */
export type DustTuningKey =
  | 'glowContrast'
  | 'glowTrim'
  | 'glowDensityScale'
  | 'glowExposure'
  | 'densityDensityScale'
  | 'densityContrast'
  | 'extinctionDensityScale'
  | 'extinctionScale'
  | 'rv'
  | 'redness';
